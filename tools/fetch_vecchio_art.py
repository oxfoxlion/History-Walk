from pathlib import Path
import hashlib,urllib.request,urllib.parse,urllib.error,json,threading
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets'/'blender'/'vecchio-art'
OUT.mkdir(parents=True,exist_ok=True)
works={
 'pisa1':'The storming of the fortress of Stampace in Pisa',
 'pisa2':'The rout of the Pisans at Torre San Vincenzo',
 'pisa3':'The emperor Massimiliano lifts the siege from Livorno',
 'siena1':'The storming of the fortress near Porta Camollia in Siena',
 'siena2':'The battle of Marciano in Val di Chiana',
 'siena3':'Capture of Porto Ercole',
 'cosimo':'Apotheosis of Cosimo I',
 'foundation':'Foundation of Florentia, a Roman settlement',
 'triumph-pisa':'Triumph after the victory on Pisa',
 'triumph-siena':'Triumph for the war against Siena',
 'arezzo':'Allegory of Arezzo',
 'pistoia':'Allegory of Pistoia',
 'chianti':'Allegory of Chianti',
 'cortona':'Allegory of Cortona and Montepulciano',
 'volterra':'Allegory of Volterra',
 'giacomini':'Speech by Antonio Giacomini for the war against Pisa in the Sala dei Duecento',
 'siena-plan':'Cosimo studies the taking of Siena',
}
stop=threading.Event()
def fetch(item):
    key,name=item
    filename='Giorgio_Vasari_-_'+name.replace(' ','_')+'_-_Google_Art_Project.jpg'
    md5=hashlib.md5(filename.encode()).hexdigest(); enc=urllib.parse.quote(filename)
    base=f'https://upload.wikimedia.org/wikipedia/commons/'
    original=f'{base}{md5[0]}/{md5[:2]}/{enc}'
    urls=[f'{base}thumb/{md5[0]}/{md5[:2]}/{enc}/960px-{enc}', original]
    dst=OUT/(key+'.jpg')
    if not dst.exists() and not stop.is_set():
        for url in urls:
            try:
                req=urllib.request.Request(url,headers={'User-Agent':'HistoryWalk-EducationalPrototype/1.0 (art-reference downloader; contact local project owner)'})
                with urllib.request.urlopen(req,timeout=25) as res:
                    data=res.read()
                if not data.startswith(b'\xff\xd8'):raise ValueError('not JPEG')
                dst.write_bytes(data)
                break
            except urllib.error.HTTPError as exc:
                print(key,repr(exc),flush=True)
                if exc.code==429: stop.set();break
            except Exception as exc: print(key,repr(exc),flush=True)
    if dst.exists():
        return key,{'title':name,'artist':'Giorgio Vasari (1511–1574) and workshop','url':'https://commons.wikimedia.org/wiki/File:'+enc,'license':'Public domain (PD-Art, Wikimedia Commons)','local':dst.name,'bytes':dst.stat().st_size}
    return key,None
if __name__=='__main__':
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
        out={k:v for k,v in ex.map(fetch,works.items()) if v}
    (OUT/'credits.json').write_text(json.dumps(out,indent=2,ensure_ascii=False),encoding='utf8')
    print('ARTWORKS',len(out),sum(v['bytes'] for v in out.values()))

