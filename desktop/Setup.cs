using System;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Windows.Forms;
using System.Security.Cryptography;
using System.Collections.Generic;

// This program only manages the files in its own embedded build.
class Setup {
    static string home;
    static string link;
    static readonly string build = Build.Id;

    static void CheckFolder(string folder) {
        Directory.CreateDirectory(folder);
        if((File.GetAttributes(folder)&FileAttributes.ReparsePoint)!=0)
            throw new IOException("安装目录不能是重定向链接。");
    }
    static string PathFor(string version, string relative) {
        string root = Path.GetFullPath(Path.Combine(home, version)) + Path.DirectorySeparatorChar;
        string path = Path.GetFullPath(Path.Combine(root,relative));
        if(!path.StartsWith(root,StringComparison.OrdinalIgnoreCase)) throw new IOException();
        return path;
    }
    static string Hash(Stream stream) {
        using(stream)
        using(var sha=SHA256.Create()) return BitConverter.ToString(sha.ComputeHash(stream));
    }
    static bool Same(string path,ZipArchiveEntry entry) {
        return File.Exists(path) && Hash(File.OpenRead(path))==Hash(entry.Open());
    }
    static dynamic Shortcut() {
        dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
        return shell.CreateShortcut(link);
    }
    static void Manage(string version, bool install) {
        CheckFolder(home);
        string folder = Path.Combine(home,version);
        string exe = PathFor(version,"InkLayer.exe");
        if(!install && !Directory.Exists(folder))return;
        CheckFolder(folder);
        dynamic shortcut=Shortcut();
        if(File.Exists(link) && !((string)shortcut.TargetPath).StartsWith(home+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))
            throw new IOException("已有同名的其他快捷方式。请先将其改名。");
        using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("application.zip"))
        using(var zip=new ZipArchive(stream,ZipArchiveMode.Read)) {
            var dirs=new SortedSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach(var entry in zip.Entries) {
                if(entry.Name=="")continue;
                string path=PathFor(version,entry.FullName);
                string parent=Path.GetDirectoryName(path);
                for(string d=parent;d.Length>=folder.Length;d=Path.GetDirectoryName(d)) {
                    if(Directory.Exists(d))CheckFolder(d);
                    dirs.Add(d);
                }
                if(install){
                    Directory.CreateDirectory(parent);
                    if(File.Exists(path)&&!Same(path,entry))throw new IOException("安装目录有改动。请先备份改动，或使用免安装版。");
                    if(!File.Exists(path)){
                        using(var input=entry.Open())
                        using(var output=new FileStream(path,FileMode.CreateNew,FileAccess.Write))input.CopyTo(output);
                    }
                    if(!Same(path,entry))throw new IOException("安装校验失败。");
                } else if(Same(path,entry)) File.Delete(path);
            }
            if(install){
                shortcut.TargetPath=exe;
                shortcut.WorkingDirectory=folder;
                shortcut.IconLocation=PathFor(version,"app.ico")+",0";
                shortcut.Save();
            } else {
                if(File.Exists(link)&&String.Equals((string)shortcut.TargetPath,exe,StringComparison.OrdinalIgnoreCase))File.Delete(link);
                foreach(var dir in dirs.Reverse())
                    if(Directory.Exists(dir)&&Directory.GetFileSystemEntries(dir).Length==0)Directory.Delete(dir);
            }
        }
    }
    static int Check() {
        string root=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"setup-test-"+Guid.NewGuid().ToString("N"));
        home=Path.Combine(root,"Programs","InkLayer");
        link=Path.Combine(root,"InkLayer.lnk");
        Manage("previous",true);
        string work=PathFor("previous","保留.inklayer.json");
        File.WriteAllText(work,"{}");
        Manage(build,true);
        Manage(build,true);
        Manage("previous",false);
        if(!File.Exists(work)||!File.Exists(link)||!File.Exists(PathFor(build,"InkLayer.exe"))||
           !String.Equals((string)Shortcut().TargetPath,PathFor(build,"InkLayer.exe"),StringComparison.OrdinalIgnoreCase) ||
           !String.Equals(((string)Shortcut().IconLocation).Replace(", ",","),PathFor(build,"app.ico")+",0",StringComparison.OrdinalIgnoreCase))return 4;
        Manage(build,false);
        return File.Exists(work)&&!File.Exists(link)&&!File.Exists(PathFor(build,"InkLayer.exe"))?0:5;
    }
    [STAThread] static int Main(string[] args) {
        bool verify=args.Length==1 && args[0]=="--self-test";
        try {
            if(verify)return Check();
            Application.EnableVisualStyles();
            home=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","InkLayer");
            link=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs),"InkLayer.lnk");
            var action=MessageBox.Show("InkLayer  "+build+"\n\n是　安装此版本并更新开始菜单快捷方式\n否　卸载此版本\n取消　退出\n\n请先关闭正在运行的墨层。用户作品及配置将保留。","InkLayer",MessageBoxButtons.YesNoCancel,MessageBoxIcon.Information,MessageBoxDefaultButton.Button3);
            if(action==DialogResult.Cancel)return 0;
            bool install=action==DialogResult.Yes;
            if(!install&&MessageBox.Show("仅移除此版本的未修改程序文件，确定继续吗？","InkLayer",MessageBoxButtons.OKCancel,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)!=DialogResult.OK)return 0;
            Manage(build,install);
            MessageBox.Show(install?"已安装。请从开始菜单打开 InkLayer。":"此版本已移除。已更改的文件和用户数据保留。","InkLayer");
            return 0;
        }catch(Exception e){
            if(!verify)MessageBox.Show(e.Message,"InkLayer");
            return 2;
        }
    }
}
