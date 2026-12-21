// Vexillum desktop host, Windows x64. Uses WebView2's standard download UI.
#define UNICODE
#define _UNICODE
#define COBJMACROS
#include <windows.h>
#include <shlobj.h>
#include <shlwapi.h>
#include <strsafe.h>
#include "WebView2.h"

typedef ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler EnvHandler;
typedef ICoreWebView2CreateCoreWebView2ControllerCompletedHandler ViewHandler;
typedef HRESULT (STDAPICALLTYPE *StartWebView)(PCWSTR,PCWSTR,ICoreWebView2EnvironmentOptions*,EnvHandler*);
static HWND window;
static WCHAR page[1024],profile[1024],loader[1024],url[4096];
static ICoreWebView2Controller *controller;
static const GUID envID={0x4e8a3389,0xc9d8,0x4bd2,{0xb6,0xb5,0x12,0x4f,0xee,0x6c,0xc1,0x4d}};
static const GUID viewID={0x6c4819f3,0xc9b7,0x4260,{0x81,0x27,0xc9,0xf5,0xbd,0xe7,0xf6,0x8c}};

// The two static handlers live for the entire process.
#define HANDLER(T,id) \
static HRESULT STDMETHODCALLTYPE T##Query(T *self, REFIID iid, void **result){ \
 if(!result)return E_POINTER; *result=NULL; \
 if(!IsEqualIID(iid,&IID_IUnknown)&&!IsEqualIID(iid,&id))return E_NOINTERFACE; \
 *result=self;return S_OK;} \
static ULONG STDMETHODCALLTYPE T##Ref(T *self){(void)self;return 1;}
HANDLER(EnvHandler,envID)
HANDLER(ViewHandler,viewID)

static void fallback(void){
 if((INT_PTR)ShellExecuteW(NULL,L"open",page,NULL,NULL,SW_SHOWNORMAL)<=32)
   MessageBoxW(NULL,L"Install Microsoft Edge WebView2 or open Vexillum.html in a modern browser.",L"Vexillum",MB_ICONERROR);
 PostMessageW(window,WM_CLOSE,0,0);
}
static void resize(void){
 if(controller){
   RECT r; GetClientRect(window,&r);
   controller->lpVtbl->put_Bounds(controller,r);
 }
}
static HRESULT STDMETHODCALLTYPE viewReady(ViewHandler *self,HRESULT status,ICoreWebView2Controller *view){
 if(FAILED(status)||!view){fallback();return S_OK;}
 controller=view;
 view->lpVtbl->AddRef(view);
 resize();
 ICoreWebView2 *web=NULL;
 HRESULT hr=view->lpVtbl->get_CoreWebView2(view,&web);
 if(SUCCEEDED(hr)&&web){
   hr=web->lpVtbl->Navigate(web,url);
   web->lpVtbl->Release(web);
 }else hr=E_FAIL;
 if(FAILED(hr))fallback();
 else{
   view->lpVtbl->put_IsVisible(view,TRUE);
   view->lpVtbl->MoveFocus(view,COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
 }
 return S_OK;
}
static ICoreWebView2CreateCoreWebView2ControllerCompletedHandlerVtbl viewMethods={ViewHandlerQuery,ViewHandlerRef,ViewHandlerRef,viewReady};
static ViewHandler viewHandler={&viewMethods};
static HRESULT STDMETHODCALLTYPE envReady(EnvHandler *self,HRESULT status,ICoreWebView2Environment *env){
 if(FAILED(status)||!env||FAILED(env->lpVtbl->CreateCoreWebView2Controller(env,window,&viewHandler)))fallback();
 return S_OK;
}
static ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandlerVtbl envMethods={EnvHandlerQuery,EnvHandlerRef,EnvHandlerRef,envReady};
static EnvHandler envHandler={&envMethods};

static LRESULT CALLBACK handle(HWND h,UINT msg,WPARAM wp,LPARAM lp){
 switch(msg){
 case WM_SIZE:resize();return 0;
 case WM_SETFOCUS:if(controller)controller->lpVtbl->MoveFocus(controller,COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);break;
 case WM_DPICHANGED:{
   RECT *r=(RECT*)lp;SetWindowPos(h,NULL,r->left,r->top,r->right-r->left,r->bottom-r->top,SWP_NOZORDER|SWP_NOACTIVATE);return 0;
 }
 case WM_DESTROY:
   if(controller){controller->lpVtbl->Close(controller);controller->lpVtbl->Release(controller);controller=NULL;}
   PostQuitMessage(0);return 0;
 }
 return DefWindowProcW(h,msg,wp,lp);
}
// Write resources through a sibling temporary file. A second instance can reuse
// an already loaded, byte-identical loader without overwriting it.
static BOOL unpack(int id,PCWSTR dest){
 HRSRC item=FindResourceW(NULL,MAKEINTRESOURCEW(id),RT_RCDATA);
 if(!item)return FALSE;
 DWORD n=SizeofResource(NULL,item),done=0;
 BYTE *data=LockResource(LoadResource(NULL,item));
 if(!data||!n)return FALSE;
 HANDLE f=CreateFileW(dest,GENERIC_READ,FILE_SHARE_READ|FILE_SHARE_DELETE,NULL,OPEN_EXISTING,0,NULL);
 if(f!=INVALID_HANDLE_VALUE){
   BOOL same=GetFileSize(f,NULL)==n;
   BYTE buf[8192];
   while(same&&done<n){
    DWORD count=0,want=min(n-done,sizeof buf);
    same=ReadFile(f,buf,want,&count,NULL)&&count==want&&!memcmp(buf,data+done,count);
    done+=count;
   }
   CloseHandle(f);if(same)return TRUE;
 }
 WCHAR temp[1100];
 if(FAILED(StringCchPrintfW(temp,1100,L"%s.%lu.tmp",dest,GetCurrentProcessId())))return FALSE;
 f=CreateFileW(temp,GENERIC_WRITE,0,NULL,CREATE_ALWAYS,FILE_ATTRIBUTE_NORMAL,NULL);
 if(f==INVALID_HANDLE_VALUE)return FALSE;
 BOOL ok=WriteFile(f,data,n,&done,NULL)&&done==n;
 CloseHandle(f);
 if(ok)ok=MoveFileExW(temp,dest,MOVEFILE_REPLACE_EXISTING|MOVEFILE_WRITE_THROUGH);
 if(!ok)DeleteFileW(temp);
 return ok;
}
int WINAPI WinMain(HINSTANCE instance,HINSTANCE prev,LPSTR cmd,int show){
 WCHAR home[MAX_PATH],dir[1024],notice[1024];
 DWORD len=4096;
 if(FAILED(SHGetFolderPathW(NULL,CSIDL_LOCAL_APPDATA,NULL,SHGFP_TYPE_CURRENT,home)))goto fail;
 StringCchPrintfW(dir,1024,L"%s\\Vexillum",home);
 CreateDirectoryW(dir,NULL);
 StringCchPrintfW(page,1024,L"%s\\Vexillum.html",dir);
 StringCchPrintfW(profile,1024,L"%s\\Profile",dir);
 StringCchPrintfW(loader,1024,L"%s\\WebView2Loader.dll",dir);
 StringCchPrintfW(notice,1024,L"%s\\ThirdParty.txt",dir);
 if(!unpack(101,page)||!unpack(103,notice)||FAILED(UrlCreateFromPathW(page,url,&len,0)))goto fail;
 SetProcessDPIAware();
 if(FAILED(CoInitializeEx(NULL,COINIT_APARTMENTTHREADED)))goto fail;
 WNDCLASSW wc={0};
 wc.hInstance=instance;wc.lpfnWndProc=handle;wc.lpszClassName=L"VexillumStudio";
 wc.hIcon=LoadIconW(instance,MAKEINTRESOURCEW(1));wc.hCursor=LoadCursorW(NULL,IDC_ARROW);
 wc.hbrBackground=GetSysColorBrush(COLOR_WINDOW);
 if(!RegisterClassW(&wc))goto fail;
 window=CreateWindowExW(0,wc.lpszClassName,L"Vexillum",WS_OVERLAPPEDWINDOW,CW_USEDEFAULT,CW_USEDEFAULT,1320,850,NULL,NULL,instance,NULL);
 if(!window)goto fail;
 ShowWindow(window,SW_SHOWMAXIMIZED);
 HMODULE dll=unpack(102,loader)?LoadLibraryExW(loader,NULL,LOAD_LIBRARY_SEARCH_SYSTEM32|LOAD_LIBRARY_SEARCH_DLL_LOAD_DIR):NULL;
 StartWebView start=dll?(StartWebView)GetProcAddress(dll,"CreateCoreWebView2EnvironmentWithOptions"):NULL;
 if(!start||FAILED(start(NULL,profile,NULL,&envHandler)))fallback();
 MSG m;
 while(GetMessageW(&m,NULL,0,0)>0){TranslateMessage(&m);DispatchMessageW(&m);}
 CoUninitialize();return 0;
 fail:
 MessageBoxW(NULL,L"Vexillum could not prepare its local files or window. Check access to Local AppData.",L"Vexillum",MB_ICONERROR);
 return 1;
}
