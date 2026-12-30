using System;
using System.IO;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
class WindowsIcon {
 public static void Main(){
  using (var input=Image.FromFile("24.png"))
  using (var io=new BinaryWriter(File.Create("BearTactix.ico"))){
   Console.WriteLine("Supplied PNG {0} x {1}",input.Width,input.Height);
   int[] sizes={16,24,32,48,64,128,256};
   io.Write((short)0);io.Write((short)1);io.Write((short)sizes.Length);
   int offset=6+16*sizes.Length;
   foreach(int s in sizes){
    using(var b=new Bitmap(s,s,PixelFormat.Format32bppArgb))
    using(var g=Graphics.FromImage(b))
    using(var mem=new MemoryStream()){
     g.InterpolationMode=InterpolationMode.HighQualityBicubic;
     g.PixelOffsetMode=PixelOffsetMode.HighQuality;
     using(var clip=new GraphicsPath()){
      clip.AddEllipse(0,0,s,s);g.SetClip(clip);
      g.DrawImage(input,new Rectangle(0,0,s,s));
     }
     b.Save(mem,ImageFormat.Png);
     io.Write((byte)s);io.Write((byte)s);io.Write((short)0);
     io.Write((short)1);io.Write((short)32);io.Write((int)mem.Length);io.Write(offset);
     long next=io.BaseStream.Position;io.BaseStream.Position=offset;
     io.Write(mem.ToArray());offset+=(int)mem.Length;io.BaseStream.Position=next;
    }
   }
  }
 }
}
