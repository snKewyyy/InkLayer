using System;
using System.IO;
using System.Drawing;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

class InkLayer : Form {
    readonly WebView2 view = new WebView2();
    readonly bool check;
    bool closing;
    string output;
    async System.Threading.Tasks.Task TestEditor(CoreWebView2 core) {
        // Exercise the same picker and export code as a normal session, using a generated PNG.
        string js = @"(()=>{
          if(!document.querySelector('.artboard input[type=file]'))return 'wait';
          if(!window.injected) {
            window.injected=true;
            const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=1536;
            canvas.toBlob(blob=>{
              const data=new DataTransfer();
              data.items.add(new File([blob],'灯塔.png',{type:'image/png'}));
              const picker=document.querySelector('.artboard input[type=file]');
              picker.files=data.files;picker.dispatchEvent(new Event('change',{bubbles:true}));
            });
          }
          const click=(name)=>Array.from(document.querySelectorAll('button')).find(el=>el.textContent.trim()===name&&!el.disabled)?.click();
          if(!document.querySelector('.source-image'))return 'image';
          if(!document.querySelector('canvas.overlay')){click('添加文字');return 'text'}
          if(!document.querySelector('dialog[open]')){click('导出');return 'export'}
          click('下载图片');return 'download'
        })()";
        for(int i=0;i<80;i++) {
            string step=await core.ExecuteScriptAsync(js);
            if(step.Contains("download"))break;
            await System.Threading.Tasks.Task.Delay(100);
        }
        for(int i=0;i<60;i++){
            await System.Threading.Tasks.Task.Delay(100);
            if(String.IsNullOrEmpty(output)||!File.Exists(output)) continue;
            try{
                using(var png = new Bitmap(output)){
                    if(png.Width!=1024||png.Height!=1536||png.GetPixel(0,0).A!=0)return;
                    for(int y=1300;y<1490;y+=2)
                        for(int x=20;x<600;x+=2)
                            if(png.GetPixel(x,y).A>0){Environment.ExitCode=0;return;}
                }
            }catch(IOException){}
        }
    }
    const string home = "https://inklayer.invalid/";
    InkLayer(bool smoke) {
        check = smoke;
        Text = "InkLayer";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        ClientSize = new Size(1280, 800);
        MinimumSize = new Size(640,480);
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Color.FromArgb(21,22,26);
        view.Dock = DockStyle.Fill;
        Controls.Add(view);
        if(check) { ShowInTaskbar=false; Opacity=0; }
        Shown += Start;
        FormClosing += Guard;
    }
    async void Guard(object sender, FormClosingEventArgs e) {
        if (closing || check || view.CoreWebView2==null) return;
        e.Cancel=true;
        try {
            string dirty = await view.ExecuteScriptAsync("document.querySelector('.source-image')!==null");
            if (dirty=="true" && MessageBox.Show("关闭墨层？请先保存工程并导出差分，未保存的编辑将丢失。", "InkLayer",MessageBoxButtons.OKCancel)!=DialogResult.OK) return;
        } catch(Exception) {}
        closing=true;
        BeginInvoke(new Action(Close));
    }
    async void Start(object sender, EventArgs e) {
        try {
            string folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"InkLayer","WebView");
            if(check)folder=Path.Combine(Path.GetTempPath(),"InkLayerCheck");
            var env = await CoreWebView2Environment.CreateAsync(null,folder);
            await view.EnsureCoreWebView2Async(env);
            var core=view.CoreWebView2;
            core.SetVirtualHostNameToFolderMapping("inklayer.invalid",Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"www"),CoreWebView2HostResourceAccessKind.DenyCors);
            core.Settings.AreHostObjectsAllowed=false;
            core.Settings.IsWebMessageEnabled=false;
            core.Settings.IsStatusBarEnabled=false;
            core.Settings.IsZoomControlEnabled=false;
            core.Settings.IsPinchZoomEnabled=false;
            core.NavigationStarting += (s,a)=>{a.Cancel=!a.Uri.StartsWith(home,StringComparison.OrdinalIgnoreCase);};
            core.NewWindowRequested += (s,a)=>{a.Handled=true;};
            core.DownloadStarting += (s,a)=>{
                a.Handled=true;
                if(!a.DownloadOperation.Uri.StartsWith("blob:"+home,StringComparison.OrdinalIgnoreCase)){a.Cancel=true;return;}
                if(check){
                    output=Path.Combine(folder,"smoke-"+Guid.NewGuid().ToString("N")+".png");
                    a.ResultFilePath=output;
                    return;
                }
                var wait = a.GetDeferral();
                BeginInvoke(new Action(()=>{
                    try{
                        using(var dialog = new SaveFileDialog()){
                            dialog.FileName=Path.GetFileName(a.ResultFilePath);
                            dialog.OverwritePrompt=true;
                            dialog.RestoreDirectory=true;
                            if(dialog.ShowDialog(this)==DialogResult.OK)a.ResultFilePath=dialog.FileName;
                            else a.Cancel=true;
                        }
                        var op=a.DownloadOperation;
                        op.StateChanged += (obj,state)=>{
                            if(op.State==CoreWebView2DownloadState.Interrupted && op.InterruptReason!=CoreWebView2DownloadInterruptReason.UserCanceled)
                                BeginInvoke(new Action(()=>MessageBox.Show(this,"文件写入失败，请检查目录和可用空间。","InkLayer")));
                        };
                    }catch(Exception){a.Cancel=true;}
                    finally{wait.Complete();}
                }));
            };
            if(check)core.NavigationCompleted += async (s,a)=>{
                try{await TestEditor(core);}
                catch(Exception){ Environment.ExitCode=3; }
                closing=true;
                view.Dispose();
                Close();
            };
            core.Navigate(home+"index.html");
        }catch(Exception ex){
            if(!check)MessageBox.Show("InkLayer requires Microsoft Edge WebView2 Runtime.\n"+ex.Message);
            Environment.ExitCode=2;
            Close();
        }
    }
    [STAThread] static void Main(string[] args) {
        bool smoke=args.Length==1 && args[0]=="--smoke";
        if(smoke) Environment.ExitCode=1;
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new InkLayer(smoke));
    }
}
