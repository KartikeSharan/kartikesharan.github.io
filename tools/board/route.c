/* Grid router: 8-way A* with a bend penalty. stdin: W H, blocked map, nets. Marks each routed net as an obstacle. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <stdint.h>
static int W,H; static uint8_t *blk; static int *g; static uint8_t *from; static uint32_t *stamp; static uint32_t cur=0;
typedef struct{int f,s;} N; static N*hp; static int hn;
static void push(int f,int s){int i=hn++;while(i){int p=(i-1)/2;if(hp[p].f<=f)break;hp[i]=hp[p];i=p;}hp[i].f=f;hp[i].s=s;}
static N pop(void){N r=hp[0],l=hp[--hn];int i=0;for(;;){int c=2*i+1;if(c>=hn)break;if(c+1<hn&&hp[c+1].f<hp[c].f)c++;if(l.f<=hp[c].f)break;hp[i]=hp[c];i=c;}hp[i]=l;return r;}
static const int dx[8]={1,1,0,-1,-1,-1,0,1},dy[8]={0,1,1,1,0,-1,-1,-1};
static int hst(int x,int y,int tx,int ty){int a=abs(x-tx),b=abs(y-ty);return a>b?10*a+4*b:10*b+4*a;}
int main(void){
  if(scanf("%d %d\n",&W,&H)!=2)return 1; long n=(long)W*H; blk=malloc(n); if(fread(blk,1,n,stdin)!=(size_t)n)return 2;
  g=malloc(n*8*sizeof(int)); from=malloc(n*8); stamp=calloc(n*8,4); hp=malloc(sizeof(N)*40000000);
  int nn; if(scanf("%d",&nn)!=1)return 3;
  for(int k=0;k<nn;k++){
    int sx,sy,tx,ty,cl,mg; if(scanf("%d %d %d %d %d %d",&sx,&sy,&tx,&ty,&cl,&mg)!=6)break;
    int x0=(sx<tx?sx:tx)-mg,x1=(sx>tx?sx:tx)+mg,y0=(sy<ty?sy:ty)-mg,y1=(sy>ty?sy:ty)+mg;
    if(x0<1)x0=1; if(y0<1)y0=1; if(x1>W-2)x1=W-2; if(y1>H-2)y1=H-2;
    cur++; hn=0; int found=-1; long pops=0;
    for(int d=0;d<8;d++){long s=((long)sy*W+sx)*8+d; g[s]=0; stamp[s]=cur; from[s]=9; push(hst(sx,sy,tx,ty),(int)s);}
    while(hn&&pops<3000000){
      N q=pop(); pops++; int s=q.s,d=s&7,c=s>>3,x=c%W,y=c/W; if(q.f>g[s]+hst(x,y,tx,ty))continue;
      if(x==tx&&y==ty){found=s;break;}
      for(int t=-1;t<=1;t++){int nd=(d+t)&7,nx=x+dx[nd],ny=y+dy[nd]; if(nx<x0||nx>x1||ny<y0||ny>y1)continue;
        long nc=(long)ny*W+nx; int near=(abs(nx-tx)<=4&&abs(ny-ty)<=4)||(abs(nx-sx)<=4&&abs(ny-sy)<=4);
        if(blk[nc]&&!near)continue;
        if((nd&1)&&!near&&blk[(long)y*W+nx]&&blk[(long)ny*W+x])continue;
        int ng=g[s]+((nd&1)?14:10)+(t?26:0); long ns=nc*8+nd;
        if(stamp[ns]!=cur||ng<g[ns]){stamp[ns]=cur;g[ns]=ng;from[ns]=(uint8_t)((d)|((t+1)<<4));push(ng+hst(nx,ny,tx,ty),(int)ns);}
      }}
    if(found<0){printf("-1\n");continue;}
    static int px[200000],py[200000]; int m=0; int s=found;
    for(;;){int c=s>>3,d=s&7; px[m]=c%W; py[m]=c/W; m++; if(from[s]==9)break; int pd=from[s]&7; int x=c%W-dx[d],y=c/W-dy[d]; s=(int)(((long)y*W+x)*8+pd); if(m>199998)break;}
    /* keep corners only */
    int o=0; static int qx[200000],qy[200000];
    for(int i=0;i<m;i++){ if(i==0||i==m-1||(px[i]-px[i-1]!=px[i+1]-px[i])||(py[i]-py[i-1]!=py[i+1]-py[i])){qx[o]=px[i];qy[o++]=py[i];}
      for(int a=-cl;a<=cl;a++)for(int b=-cl;b<=cl;b++)if(a*a+b*b<=cl*cl+1){int x=px[i]+a,y=py[i]+b;if(x>=0&&x<W&&y>=0&&y<H)blk[(long)y*W+x]=1;}}
    printf("%d",o); for(int i=0;i<o;i++)printf(" %d %d",qx[i],qy[i]); printf("\n");
  }
  return 0;}
