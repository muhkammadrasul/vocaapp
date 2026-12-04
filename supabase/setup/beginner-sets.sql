-- 10 ta Beginner to'plam (har birida 50 so'z) va "Beginner Vocabulary" papkasi.
-- SQL Editor'da bir marta ishga tushiriladi. EMAIL o'rniga dasturga kiradigan emailingiz yoziladi.
-- Qayta ishga tushirilsa takror qo'shmaydi.
do $do$
declare
  uid uuid;
  fid uuid;
  sid uuid;
  item record;
  pair text;
  n int;
begin
  select u.id into uid from auth.users u join public.profiles p on p.id = u.id where u.email = 'EMAIL';
  if uid is null then raise exception 'Bunday emailli foydalanuvchi topilmadi'; end if;

  select id into fid from public.folders where user_id = uid and name = 'Beginner Vocabulary' limit 1;
  if fid is null then
    insert into public.folders (user_id, name) values (uid, 'Beginner Vocabulary') returning id into fid;
  end if;

  for item in
    select * from (values
('Beginner 1: Family and people', $w$
family=oila;mother=ona;father=ota;parents=ota-ona;son=o'g'il;daughter=qiz farzand;brother=aka-uka;sister=opa-singil;grandmother=buvi;grandfather=bobo
uncle=amaki;aunt=xola;cousin=amakivachcha;nephew=jiyan (o'g'il);niece=jiyan (qiz);husband=er;wife=xotin;child=bola;baby=chaqaloq;boy=o'g'il bola
girl=qiz bola;man=erkak;woman=ayol;person=odam;people=odamlar;friend=do'st;neighbour=qo'shni;guest=mehmon;relative=qarindosh;twins=egizaklar
adult=katta yoshli odam;teenager=o'smir;bride=kelin;groom=kuyov;wedding=to'y;marriage=nikoh;name=ism;surname=familiya;age=yosh;birthday=tug'ilgan kun
address=manzil;job=ish;worker=ishchi;doctor=shifokor;teacher=o'qituvchi;driver=haydovchi;farmer=dehqon;cook=oshpaz;police officer=militsioner;engineer=muhandis
$w$),
('Beginner 2: Home and furniture', $w$
house=hovli uy;flat=kvartira;room=xona;kitchen=oshxona;bedroom=yotoqxona;bathroom=hammom;living room=mehmonxona;garden=bog';yard=hovli;roof=tom
wall=devor;floor=pol;ceiling=shift;door=eshik;window=deraza;stairs=zinapoya;balcony=balkon;key=kalit;lock=qulf;table=stol
chair=stul;bed=karavot;sofa=divan;wardrobe=shkaf;shelf=tokcha;mirror=ko'zgu;carpet=gilam;curtain=parda;lamp=chiroq;pillow=yostiq
blanket=ko'rpa;towel=sochiq;soap=sovun;toothbrush=tish cho'tkasi;comb=taroq;plate=likopcha;cup=piyola;glass=stakan;spoon=qoshiq;fork=sanchqi
knife=pichoq;pot=qozon;pan=tova;kettle=choynak;fridge=muzlatkich;cooker=plita;washing machine=kir yuvish mashinasi;broom=supurgi;bucket=chelak;clock=devor soati
$w$),
('Beginner 3: Food and drinks', $w$
food=ovqat;bread=non;rice=guruch;meat=go'sht;beef=mol go'shti;chicken=tovuq go'shti;fish=baliq;egg=tuxum;milk=sut;cheese=pishloq
butter=sariyog';yogurt=qatiq;salt=tuz;sugar=shakar;oil=yog';flour=un;honey=asal;soup=sho'rva;salad=salat;sandwich=buterbrod
fruit=meva;apple=olma;banana=banan;orange=apelsin;grapes=uzum;peach=shaftoli;pear=nok;melon=qovun;watermelon=tarvuz;cherry=gilos
vegetable=sabzavot;potato=kartoshka;tomato=pomidor;cucumber=bodring;onion=piyoz;garlic=sarimsoq;carrot=sabzi;cabbage=karam;pepper=qalampir;pumpkin=qovoq
water=suv;tea=choy;coffee=qahva;juice=sharbat;breakfast=nonushta;lunch=tushlik;dinner=kechki ovqat;sweet=shirinlik;cake=tort;ice cream=muzqaymoq
$w$),
('Beginner 4: School and study', $w$
school=maktab;classroom=sinf xonasi;lesson=dars;subject=fan;homework=uy vazifasi;exam=imtihon;mark=baho;pupil=o'quvchi;student=talaba;university=universitet
library=kutubxona;book=kitob;notebook=daftar;textbook=darslik;pen=ruchka;pencil=qalam;rubber=o'chirg'ich;ruler=chizg'ich;bag=sumka;desk=parta
board=doska;chalk=bo'r;paper=qog'oz;dictionary=lug'at;map=xarita;globe=globus;scissors=qaychi;glue=yelim;paint=bo'yoq;picture=rasm
word=so'z;sentence=gap;letter=harf;alphabet=alifbo;number=raqam;question=savol;answer=javob;page=sahifa;story=hikoya;poem=she'r
language=til;maths=matematika;science=tabiiy fanlar;history=tarix;geography=geografiya;music=musiqa;art=san'at;sport=sport;break=tanaffus;holiday=ta'til
$w$),
('Beginner 5: Body and health', $w$
body=tana;head=bosh;hair=soch;face=yuz;forehead=peshona;eye=ko'z;eyebrow=qosh;ear=quloq;nose=burun;mouth=og'iz
lip=lab;tooth=tish;tongue=til (a'zo);chin=iyak;cheek=yonoq;neck=bo'yin;shoulder=yelka;arm=qo'l;elbow=tirsak;hand=qo'l kafti
finger=barmoq;nail=tirnoq;chest=ko'krak;back=orqa;stomach=qorin;leg=oyoq;knee=tizza;foot=oyoq panjasi;heel=tovon;skin=teri
heart=yurak;blood=qon;bone=suyak;brain=miya;health=salomatlik;illness=kasallik;headache=bosh og'rig'i;toothache=tish og'rig'i;cold=shamollash;cough=yo'tal
fever=isitma;pain=og'riq;medicine=dori;hospital=kasalxona;nurse=hamshira;patient=bemor;pharmacy=dorixona;rest=dam olish;sleep=uyqu;exercise=mashq
$w$),
('Beginner 6: Clothes and colours', $w$
clothes=kiyim;shirt=ko'ylak (erkaklar);T-shirt=futbolka;dress=ko'ylak (ayollar);skirt=yubka;trousers=shim;jeans=jinsi shim;shorts=kalta shim;sweater=sviter;jacket=kurtka
coat=palto;suit=kostyum;tie=galstuk;belt=kamar;hat=shlyapa;cap=kepka;scarf=sharf;gloves=qo'lqop;socks=paypoq;shoes=tufli
boots=etik;slippers=shippak;sandals=sandal;trainers=krossovka;pocket=cho'ntak;button=tugma;glasses=ko'zoynak;watch=qo'l soati;ring=uzuk;earrings=zirak
umbrella=soyabon;handkerchief=dastro'mol;wallet=hamyon;uniform=forma;size=o'lcham;colour=rang;red=qizil;blue=ko'k;green=yashil;yellow=sariq
black=qora;white=oq;brown=jigarrang;grey=kulrang;pink=pushti;purple=binafsha;orange colour=to'q sariq;gold=tilla rang;silver=kumush rang;light blue=havorang
$w$),
('Beginner 7: Animals and nature', $w$
animal=hayvon;cat=mushuk;dog=it;cow=sigir;horse=ot;sheep=qo'y;goat=echki;donkey=eshak;camel=tuya;rabbit=quyon
hen=tovuq;rooster=xo'roz;duck=o'rdak;goose=g'oz;bird=qush;pigeon=kaptar;sparrow=chumchuq;eagle=burgut;lion=sher;tiger=yo'lbars
bear=ayiq;wolf=bo'ri;fox=tulki;elephant=fil;monkey=maymun;snake=ilon;frog=qurbaqa;mouse=sichqon;bee=asalari;butterfly=kapalak
ant=chumoli;fly=pashsha;nature=tabiat;tree=daraxt;flower=gul;grass=o't;leaf=barg;forest=o'rmon;mountain=tog';river=daryo
lake=ko'l;sea=dengiz;desert=cho'l;field=dala;stone=tosh;sand=qum;sky=osmon;sun=quyosh;moon=oy;star=yulduz
$w$),
('Beginner 8: City and transport', $w$
city=shahar;village=qishloq;street=ko'cha;road=yo'l;square=maydon;park=istirohat bog'i;bridge=ko'prik;building=bino;shop=do'kon;market=bozor
supermarket=supermarket;bank=bank;post office=pochta;mosque=masjid;museum=muzey;theatre=teatr;cinema=kinoteatr;restaurant=restoran;cafe=kafe;hotel=mehmonxona (otel)
station=bekat;airport=aeroport;stadium=stadion;factory=zavod;office=idora;corner=burchak;traffic light=svetofor;pavement=yo'lka;fountain=favvora;zoo=hayvonot bog'i
car=mashina;bus=avtobus;taxi=taksi;train=poyezd;plane=samolyot;ship=kema;boat=qayiq;bicycle=velosiped;motorbike=mototsikl;lorry=yuk mashinasi
metro=metro;ticket=chipta;passenger=yo'lovchi;journey=safar;luggage=yuk;passport=pasport;left=chap;right=o'ng;straight=to'g'riga;near=yaqin
$w$),
('Beginner 9: Common verbs', $w$
be=bo'lmoq;have=ega bo'lmoq;do=qilmoq;go=bormoq;come=kelmoq;see=ko'rmoq;look=qaramoq;hear=eshitmoq;listen=tinglamoq;say=aytmoq
speak=gapirmoq;ask=so'ramoq;reply=javob bermoq;read=o'qimoq;write=yozmoq;draw=rasm chizmoq;learn=o'rganmoq;teach=o'rgatmoq;know=bilmoq;think=o'ylamoq
understand=tushunmoq;remember=eslamoq;forget=unutmoq;eat=yemoq;drink=ichmoq;wake up=uyg'onmoq;get up=o'rnidan turmoq;wash=yuvmoq;sit=o'tirmoq;stand=tik turmoq
walk=yurmoq;run=yugurmoq;jump=sakramoq;swim=suzmoq;play=o'ynamoq;sing=kuylamoq;dance=raqsga tushmoq;work=ishlamoq;buy=sotib olmoq;sell=sotmoq
give=bermoq;take=olmoq;open=ochmoq;close=yopmoq;start=boshlamoq;finish=tugatmoq;help=yordam bermoq;love=sevmoq;want=xohlamoq;wait=kutmoq
$w$),
('Beginner 10: Adjectives and time', $w$
big=katta;small=kichik;long=uzun;short=qisqa;tall=baland bo'yli;high=baland;low=past;new=yangi;old=eski;young=yosh (navqiron)
good=yaxshi;bad=yomon;beautiful=chiroyli;ugly=xunuk;clean=toza;dirty=iflos;hot=issiq;warm=iliq;cool=salqin;freezing=juda sovuq
fast=tez;slow=sekin;easy=oson;difficult=qiyin;happy=baxtli;sad=xafa;strong=kuchli;weak=kuchsiz;rich=boy;poor=kambag'al
time=vaqt;hour=soat;minute=daqiqa;day=kun;week=hafta;month=oy (taqvim);year=yil;today=bugun;tomorrow=ertaga;yesterday=kecha
morning=ertalab;afternoon=tushdan keyin;evening=kechqurun;night=tun;spring=bahor;summer=yoz;autumn=kuz;winter=qish;always=har doim;never=hech qachon
$w$)
    ) as v (title, words)
  loop
    if exists (select 1 from public.study_sets where owner_id = uid and title = item.title) then continue; end if;
    insert into public.study_sets (owner_id, title, description, term_lang, def_lang, level, category, visibility, status)
    values (uid, item.title, 'Beginner (A1) vocabulary', 'en-US', 'uz-UZ', 'a1', 'Vocabulary', 'private', 'published')
    returning id into sid;
    n := 0;
    foreach pair in array regexp_split_to_array(btrim(item.words, E' \n\r'), E'[;\r\n]+') loop
      insert into public.flashcards (set_id, position, term, definition)
      values (sid, n, split_part(pair, '=', 1), split_part(pair, '=', 2));
      n := n + 1;
    end loop;
    insert into public.user_sets (user_id, set_id, folder_id) values (uid, sid, fid);
  end loop;
end $do$;

select s.title, count(c.id) as sozlar
from public.study_sets s join public.flashcards c on c.set_id = s.id
where s.title like 'Beginner %:%' and s.owner_id = (select id from auth.users where email = 'EMAIL')
group by s.title order by min(s.created_at), s.title;
