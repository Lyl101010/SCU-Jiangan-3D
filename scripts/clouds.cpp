// Build the summer cloud field in local kilometres. X east, Z south.
// This offline calculation has no effect on the site's JS dependencies.
// See docs/DAYLIGHT.md for the hemisphere projection and approximations.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <random>
#include <vector>

using std::sqrt;
using std::min;
using std::max;
constexpr float pi = 3.14159265359f;
float sat(float v){ return std::clamp(v,0.f,1.f); }
float sq(float v){return v*v;}
float lerp(float a,float b,float t){return a+t*(b-a);}
float smooth(float t){ t=sat(t); return t*t*(3-2*t); }

struct V {
    float x,y,z;
    V operator+(V a) const {return {x+a.x,y+a.y,z+a.z};}
    V operator*(float a) const {return {x*a,y*a,z*a};}
    float norm() const {return sqrt(x*x+y*y+z*z);}
    V unit() const {return *this*(1.f/norm());}
};

struct Random {
    std::mt19937 gen;
    float roll(float a=0,float b=1){
        return lerp(a,b,float(gen()>>8)*(1.f/16777216));
    }
};

// A fixed lattice is shared across the billows of each formation.
constexpr int lattice=64;
float samples[lattice*lattice*lattice];
int slot(int x,int y,int z){
    return (x&63)+((y&63)<<6)+((z&63)<<12);
}
float noise(V p){
    const int i=int(floorf(p.x)),j=int(floorf(p.y)),k=int(floorf(p.z));
    const float a=smooth(p.x-i),b=smooth(p.y-j),c=smooth(p.z-k);
    auto row=[&](int y,int z){
        return lerp(samples[slot(i,y,z)],samples[slot(i+1,y,z)],a);
    };
    return lerp(lerp(row(j,k),row(j+1,k),b),lerp(row(j,k+1),row(j+1,k+1),b),c);
}

float billows(V p){
    float s=0,w=.53f;
    for(int i=0;i<5;i++){
        s+=w*noise(p);
        // Rotate the sampling lattice between scales to break axial streaks.
        p=V{p.x*.80f-p.z*.60f,p.z*.80f+p.x*.60f,p.y}*2.11f+V{14,2,35};
        w*=.535f;
    }
    return s;
}

struct Bank{
    float azimuth,range,halfWidth,halfDepth,base,rise;
    unsigned seed;
};
struct Puff{
    V p,r;
    float field(V t) const{
        return 1-sq((t.x-p.x)*r.x)-sq((t.y-p.y)*r.y)-sq((t.z-p.z)*r.z);
    }
};
struct Voxel{
    float density=0,sun=0,sky=0;
};
Voxel mix(Voxel a,Voxel b,float f){
    return {lerp(a.density,b.density,f),lerp(a.sun,b.sun,f),lerp(a.sky,b.sky,f)};
}
struct Pixel{
    float cover=0,direct=0,ambient=0;
};

// A variable resolution grid per bank. First integrate two optical depths
// along the light direction and straight up, then gather along each eye ray.
struct Volume {
    const Bank bank;
    const float sine,cosine;
    V lo,hi;
    int nx,ny,nz;
    float cell;
    std::vector<Puff> lobes;
    std::vector<Voxel> grid;

    Volume(const Bank& shape,int size):
       bank(shape),sine(sinf(bank.azimuth*pi/180)),cosine(cosf(bank.azimuth*pi/180)){
        lo={-bank.halfWidth*1.31f,bank.base-.2f*bank.rise,bank.range-bank.halfDepth*1.4f};
        hi={-lo.x,bank.base+bank.rise*1.36f,bank.range+bank.halfDepth*1.4f};
        // Roughly one sample per two projected texels. Cap work and
        // memory on large clouds, and retain detail for distant low clouds.
        cell=std::clamp(3.85f*bank.range/size,.005f,.024f);
        cell=max(cell,max(hi.x*2/324,max((hi.y-lo.y)/212,(hi.z-lo.z)/206)));
        nx=2+int((hi.x-lo.x)/cell);
        ny=2+int((hi.y-lo.y)/cell);
        nz=2+int((hi.z-lo.z)/cell);
        grid.resize(nx*ny*nz);
        shapePuffs();
        integrate();
    }
    void shapePuffs(){
        Random r{std::mt19937(bank.seed)};
        auto add=[&](float x,float y,float z,float w,float h,float d){
            lobes.push_back({{x,y,z},{1/w,1/h,1/d}});
        };
        add(0,.18f,0,.95f,.20f,.78f);
        // Low shelf, rising lobes and a broken perimeter. The same density
        // function is used when integrating shadows and visible opacity.
        float summit=r.roll(-.46f,.46f);
        for(int i=0;i<7;i++){
            float x=r.roll(-.08f,.08f)+.246f*(i-3);
            float top=(.55f+.51f*expf(-sq((x-summit)*1.85f)))*r.roll(.71f,1.08f);
            float y=top*.54f, z=r.roll(-.31f,.31f);
            float w=r.roll(.21f,.36f),depth=r.roll(.38f,.62f);
            add(x,y,z,w,top-y,depth);
            for(int j=0;j<4;j++){
                float a=pi*.5f*j+r.roll(-.8f,.8f),rise=r.roll(-.68f,.70f);
                float length=sqrt(1-rise*rise)*r.roll(.72f,1.04f);
                float h=r.roll(.09f,.19f);
                add(x+cosf(a)*w*length,y+rise*(top-y),z+sinf(a)*depth*length,
                    h*r.roll(.59f,1.39f),h,h*r.roll(1.1f,1.88f));
            }
        }
    }

    float density(V p)const{
        V t={p.x/bank.halfWidth,(p.y-bank.base)/bank.rise,(p.z-bank.range)/bank.halfDepth};
        float bound=smooth((1.30f-std::abs(t.x))*6)*smooth((1.385f-std::abs(t.z))*4.8f)
                   *smooth((t.y+.16f)*6.5f)*smooth((1.33f-t.y)*6);
        if(bound<.0001f)return 0;
        V q=p*(1.15f/max(.38f,bank.rise))+V{bank.seed*.63f,.5f,2.34f};
        V curl={noise(q*4.7f),noise(q*3.29f+V{9,12,7}),noise(q*3.9f+V{29,11,3})};
        t=t+V{curl.x*.145f,curl.y*.124f,curl.z*.207f};
        float f=-1.36f;
        for(const Puff& s:lobes)f=max(f,s.field(t));
        if(f<-1.24f)return 0;
        float lump=billows(q*8.6f+curl*.52f);
        f+=lump*1.84f-.265f;
        float base=smooth((t.y+.015f+lump*.065f)*10.6f);
        return 21.f*bound*base*smooth((f+.36f)*1.21f)*(.69f+.31f*sat(lump+.55f));
    }
    int index(int x,int y,int z)const{return x+nx*(z+nz*y);}
    Voxel sample(V p)const{
        const int x=int(p.x),y=int(p.y),z=int(p.z);
        if(p.x<0||p.y<0||p.z<0||x+1>=nx||y+1>=ny||z+1>=nz)return {};
        int i=index(x,y,z);
        float a=p.x-x,c=p.z-z;
        auto slab=[&](int j){
            return mix(mix(grid[j],grid[j+1],a),mix(grid[j+nx],grid[j+nx+1],a),c);
        };
        return mix(slab(i),slab(i+nx*nz),p.y-y);
    }
    void integrate(){
        // Daylight is (1.03,1,.21), as in src/world/twilight.ts.
        const float sunU=-1.03f*sine+.21f*cosine,sunV=1.03f*cosine+.21f*sine;
        const float length=cell*sqrt(1+sq(sunU)+sq(sunV));
        for(int y=ny-2;y>=0;y--){
            for(int z=0;z<nz-1;z++)for(int x=0;x<nx-1;x++){
                Voxel& g=grid[index(x,y,z)];
                g.density=density(lo+V{float(x),float(y),float(z)}*cell);
                Voxel above=grid[index(x,y+1,z)];
                g.sky=above.sky+cell*(g.density+above.density)*.5f;
                if(y==ny-2)continue;
                Voxel next=sample({x+sunU,float(y+1),z+sunV});
                g.sun=next.sun+length*(g.density+next.density)*.5f;
            }
        }
        // A soft diffuse lobe retains illumination deeper in the cloud.
        // Store density-weighted sources so trilinear filtering doesn't
        // turn empty cells into a dark outline at the edge.
        for(auto& g:grid){
            g.sun=g.density*(.67f*expf(-g.sun*.55f)+.33f*expf(-g.sun*.10f));
            g.sky=g.density*expf(-g.sky*.125f);
        }
    }

    void scatter(V ray,Pixel& p)const{
        const float v=ray.x*cosine+ray.z*sine;
        if(v<=0.f||ray.y*hi.z<lo.y*v||ray.y*lo.z>hi.y*v)return;
        const float u=-ray.x*sine+ray.z*cosine;
        if(std::abs(u)*lo.z>hi.x*v)return;
        const float entry=max(lo.y/ray.y,lo.z/v);
        const float exit=min(min(hi.y/ray.y,hi.z/v),hi.x/max(std::abs(u),1.e-6f));
        if(entry>=exit)return;
        const int n=1+int((exit-entry)/cell);
        const float step=(exit-entry)/n;
        const V d={u,ray.y,v};
        V at=(d*(entry+step*.5f)+lo*(-1))*(1/cell);
        const V delta=d*(step/cell);
        for(int i=0;i<n && p.cover<.99985f;i++,at=at+delta){
            const Voxel g=sample(at);
            if(g.density<.0001f)continue;
            const float alpha=(1-p.cover)*(1-expf(-g.density*step));
            p.cover+=alpha;
            p.direct+=alpha*g.sun/g.density;
            p.ambient+=alpha*g.sky/g.density;
        }
    }
};

// Store the positive hemisphere in a square. The top of the dome
// lies at the centre. The four sides share only the geometric horizon.
V direction(int x,int y,int n){
    const float u=(x+.5f)/n-.5f,v=(y+.5f)/n-.5f;
    float east=u+v,south=u-v;
    return V{east,max(0.f,1-std::abs(east)-std::abs(south)),south}.unit();
}

std::vector<Bank> banks(){
    // Cloud centres are artistic estimates. Keep the horizon to the west
    // clear and let the taller central bank rise to the east of the lake.
    std::vector<Bank> groups{
        {-6,2.9f,.5f,.41f,1.42f,.94f,824},
        {7,2.87f,.245f,.21f,1.39f,.41f,735},
        {19,2.66f,.345f,.37f,1.38f,.67f,545},
        {47,2.92f,.765f,.685f,1.26f,1.12f,298},
        {66,2.78f,.344f,.43f,1.47f,.425f,913},
        {37,3.22f,.34f,.21f,1.43f,.38f,807},
        {28,3.54f,.24f,.19f,1.53f,.325f,286},
        {83,5.61f,1.17f,.65f,1.32f,.91f,746},
        {96,1.87f,.66f,.40f,1.49f,1.03f,197},
        {126,3.59f,1.41f,.62f,1.42f,.84f,393},
        {149,2.25f,.65f,.56f,1.31f,.74f,943},
        {162,4.03f,.37f,.40f,1.23f,.37f,796},
        {188,2.73f,1.13f,.48f,1.61f,.76f,973},
        {221,1.39f,.75f,.42f,1.31f,.55f,570},
        {237,3.96f,1.32f,.76f,1.29f,1.16f,961},
        {258,4.16f,.80f,.57f,1.31f,.56f,646},
        {269,2.44f,.51f,.53f,1.17f,.65f,13},
        {299,3.86f,1.51f,.83f,1.33f,.86f,322},
        {319,1.86f,.70f,.49f,1.47f,.81f,821},
        {332,4.47f,.90f,.56f,1.42f,.76f,373},
        {351,6.34f,.46f,.32f,1.39f,.41f,18}
    };
    Random r{std::mt19937(48439)};
    for(int i=0;i<38;i++){
        float a=i*(360.f/38)+r.roll(-4,4);
        float range=r.roll(8.89f,17.8f);
        float scale=r.roll(.47f,1.35f);
        if(i%3==0){scale*=.58f;range*=1.08f;}
        if(a>153&&a<231){scale*=.54f;range*=1.83f;}
        groups.push_back({a,range,scale*r.roll(.61f,1.6f),.47f,r.roll(1.06f,1.36f),
                          r.roll(.28f,.78f)*scale,1743u+unsigned(i)*13});
    }
    std::sort(groups.begin(),groups.end(),[](const Bank& a,const Bank& b){return a.range<b.range;});
    return groups;
}

int main(int argc,char** argv){
    if(argc!=2)return 1;
    const int n=std::atoi(argv[1]);
    if(n<128||n>4096)return 1;
    Random r{std::mt19937(826943)};
    for(float& v:samples)v=r.roll(-1,1);
    std::vector<Pixel> pixels(n*n);
    std::vector<V> rays(n*n);
    for(int j=0;j<n*n;j++)rays[j]=direction(j%n,j/n,n);
    for(const Bank& b:banks()){
        Volume volume(b,n);
        for(int j=0;j<n*n;j++)volume.scatter(rays[j],pixels[j]);
    }
    std::vector<uint8_t> rgb(n*n*3);
    for(int j=0;j<n*n;j++){
        auto p=pixels[j];
        auto byte=[](float x){return uint8_t(sat(x)*255+.5f);};
        rgb[3*j]=byte(p.direct);
        rgb[3*j+1]=byte(p.cover);
        rgb[3*j+2]=byte(p.ambient);
    }
    return std::fwrite(rgb.data(),1,rgb.size(),stdout)==rgb.size()?0:1;
}
