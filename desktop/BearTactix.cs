using System;
using System.Drawing;
using System.Windows.Forms;
using System.IO;
using System.Threading;
using System.Threading.Tasks;
using System.Reflection;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
[assembly:AssemblyTitle("BearTactix")]
[assembly:AssemblyProduct("BearTactix")]
[assembly:AssemblyCompany("Grizzly Bears")]
[assembly:AssemblyDescription("BearTactix - Offline Tactical Command")]
[assembly:AssemblyVersion("1.0.0.0")]
[assembly:AssemblyFileVersion("1.0.0.0")]

static class Entry {
 [STAThread] static void Main(){
  Application.EnableVisualStyles();
  Application.SetCompatibleTextRenderingDefault(false);
  Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
  Application.ThreadException+=(s,e)=>Fail(e.Exception.Message);
  try{
   bool first;
   using(var guard=new Mutex(true,@"Local\GrizzlyBears.BearTactix.v1"
    ,out first)){
    if(!first){MessageBox.Show("BearTactix is already open. Use Alt+Tab to return to the map.","BearTactix");return;}
    Application.Run(new Desk());
   }
  }catch(Exception e){Fail(e.Message);}
 }
 public static void Fail(string message){
  MessageBox.Show(message,"BearTactix",MessageBoxButtons.OK,MessageBoxIcon.Warning);
  Application.Exit();
 }
}
partial class Desk : Form {
 const string Home="https://beartactix.invalid/index.html";
 readonly string viewer=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"viewer");
 readonly WebView2 web=new WebView2();
 readonly Label wait=new Label();
 FormWindowState prior;
 Rectangle saved;
 bool full;
 [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr window,int attr,ref int value,int size);
 public Desk(){
  Text="BearTactix";Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
  StartPosition=FormStartPosition.CenterScreen;
  BackColor=Color.FromArgb(15,20,24);
  MinimumSize=new Size(880,580);ClientSize=new Size(1360,830);
  WindowState=FormWindowState.Maximized;
  wait.Text="BearTactix\r\nOpening the Bermuda atlas…";
  wait.TextAlign=ContentAlignment.MiddleCenter;wait.ForeColor=Color.FromArgb(247,189,84);
  wait.Font=new Font("Segoe UI",15,FontStyle.Bold);wait.Dock=DockStyle.Fill;
  web.Dock=DockStyle.Fill;web.DefaultBackgroundColor=BackColor;web.AllowExternalDrop=false;
  Controls.Add(web);Controls.Add(wait);wait.BringToFront();
  Shown+=Start;
 }
 protected override void OnHandleCreated(EventArgs e){
  base.OnHandleCreated(e);
  int on=1;DwmSetWindowAttribute(Handle,20,ref on,4);
 }
 void Fullscreen(){
  if(!full){
   prior=WindowState;saved=prior==FormWindowState.Normal?Bounds:RestoreBounds;
   Rectangle screen=Screen.FromControl(this).Bounds;
   WindowState=FormWindowState.Normal;FormBorderStyle=FormBorderStyle.None;
   Bounds=screen;full=true;
  }else{
   FormBorderStyle=FormBorderStyle.Sizable;Bounds=saved;WindowState=prior;full=false;
  }
  web.Focus();
 }
 async void Start(object sender,EventArgs args){
  try{
   foreach(string file in new[]{"index.html","map.js","desktop.css","24.png","catalogue.json","cards/A.jpg","street/A.js","data/island.png","data/tiles/0/0/0.webp"})
    if(!File.Exists(Path.Combine(viewer,file)))throw new FileNotFoundException("Missing viewer file: "+file+". Extract the complete BearTactix package before launching.");
   foreach(string folder in new[]{"data/heights","data/gpu","data/quality"})
    if(!Directory.Exists(Path.Combine(viewer,folder)))throw new DirectoryNotFoundException("Missing viewer folder: "+folder);
   string profile=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"BearTactix","Profile");
   var env=await CoreWebView2Environment.CreateAsync(null,profile);
   if(IsDisposed)return;
   await web.EnsureCoreWebView2Async(env);
   if(IsDisposed)return;
   var core=web.CoreWebView2;
   core.SetVirtualHostNameToFolderMapping("beartactix.invalid",viewer,CoreWebView2HostResourceAccessKind.DenyCors);
   var settings=core.Settings;
   settings.AreHostObjectsAllowed=false;settings.IsWebMessageEnabled=false;
   settings.AreDefaultContextMenusEnabled=false;settings.IsStatusBarEnabled=false;
   settings.AreDevToolsEnabled=false;settings.IsZoomControlEnabled=false;
   settings.AreBrowserAcceleratorKeysEnabled=false;settings.IsPinchZoomEnabled=false;
   settings.IsPasswordAutosaveEnabled=false;settings.IsGeneralAutofillEnabled=false;
   settings.IsBuiltInErrorPageEnabled=false;
   core.NavigationStarting+=(s,e)=>{if(e.Uri.Split('#')[0]!=Home)e.Cancel=true;};
   core.PermissionRequested+=(s,e)=>e.State=CoreWebView2PermissionState.Deny;
   core.NewWindowRequested+=(s,e)=>{
    e.Handled=true;
    if(e.Uri=="https://beartactix.invalid/licenses.txt")BeginInvoke((Action)Licenses);
   };
   core.DownloadStarting+=Save;
   bool pressed=false;
   web.KeyDown+=(s,e)=>{
    if(e.KeyCode==Keys.F11){
     e.Handled=true;
     if(!pressed)BeginInvoke((Action)Fullscreen);
     pressed=true;
    }
   };
   web.KeyUp+=(s,e)=>{if(e.KeyCode==Keys.F11)pressed=false;};
   web.LostFocus+=(s,e)=>pressed=false;
   core.ContainsFullScreenElementChanged+=(s,e)=>{if(full!=core.ContainsFullScreenElement)Fullscreen();};
   core.NavigationCompleted+=Loaded;
   web.Source=new Uri(Home
    );
  }catch(WebView2RuntimeNotFoundException){Entry.Fail("Microsoft Edge WebView2 Runtime is required. Install the x64 Evergreen Runtime and reopen BearTactix.");}
   catch(Exception ex){if(!IsDisposed)Entry.Fail("Unable to open BearTactix.\r\n"+ex.Message);}
 }
 void Save(object sender,CoreWebView2DownloadStartingEventArgs e){
  if(!e.DownloadOperation.Uri.StartsWith("blob:https://beartactix.invalid/") ||
     !String.Equals(Path.GetExtension(e.ResultFilePath),".json",StringComparison.OrdinalIgnoreCase)){e.Cancel=true;return;}
  var hold=e.GetDeferral();e.Handled=true;
  BeginInvoke((Action)delegate {
   try{
    using(var dialog=new SaveFileDialog()){
     dialog.Title="Export BearTactix strategy";dialog.Filter="Strategy (*.json)|*.json";
     dialog.DefaultExt="json";dialog.FileName=Path.GetFileName(e.ResultFilePath);dialog.OverwritePrompt=true;
     if(dialog.ShowDialog(this)!=DialogResult.OK)e.Cancel=true;
     else e.ResultFilePath=dialog.FileName;
    }
   }catch{e.Cancel=true;}finally{hold.Complete();}
  });
 }
 void Licenses(){
  using(var f=new Form{Text="BearTactix  •  Licenses",Size=new Size(740,580),StartPosition=FormStartPosition.CenterParent,Icon=Icon}){
   f.Controls.Add(new TextBox{Multiline=true,ReadOnly=true,ScrollBars=ScrollBars.Vertical,Dock=DockStyle.Fill,
    Font=new Font("Segoe UI",10),Text=File.ReadAllText(Path.Combine(viewer,"licenses.txt")).Replace("\r\n","\n").Replace("\n","\r\n")});
   f.ShowDialog(this);
  }
 }
 async void Loaded(object sender,CoreWebView2NavigationCompletedEventArgs e){
  try{
   if(!e.IsSuccess){Entry.Fail("Unable to load the offline atlas. "+e.WebErrorStatus);return;}
   if(await web.ExecuteScriptAsync("!!(document.getElementById('browse').onclick && document.querySelector('#tools button'))")!="true"){
    Entry.Fail("BearTactix could not initialize. Check that all application files are together.");return;
   }
   wait.Hide();web.Focus();
  }catch(Exception ex){if(!IsDisposed)Entry.Fail(ex.ToString());}
 }
}
