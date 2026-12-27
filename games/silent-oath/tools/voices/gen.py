# Silent Oath voice pack generator (ElevenLabs). The API key is supplied by the environment / gateway; never commit it.
# Usage: python3 tools/voices/gen.py count|sample|full   (needs voices_orig.json + lines_code.json from extract.cjs)
import json, hashlib, os, subprocess, sys, re, time, concurrent.futures as cf, urllib.request
ROOT=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../..')); OUT=ROOT+'/public/audio/v'; CACHE=os.environ.get('VOICE_CACHE','/tmp/so-voice-cache')
os.makedirs(OUT, exist_ok=True)
cast=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'cast.json')))
MODEL='eleven_multilingual_v2'
SILENT={'Headline','Note','Tip','Hint'}
def key(vid,stab,style,text): return hashlib.sha1(f'{vid}|{MODEL}|{stab}|{style}|{text}'.encode()).hexdigest()[:20]
used=[0]
def tts(speaker,text):
    vid,_,stab,style=cast[speaker]
    k=key(vid,stab,style,text); p=f'{CACHE}/{k}.mp3'
    if os.path.exists(p) and os.path.getsize(p)>500: return p
    body=json.dumps({'text':text,'model_id':MODEL,'voice_settings':{'stability':stab,'similarity_boost':0.8,'style':style,'use_speaker_boost':True}}).encode()
    for a in range(5):
        r=subprocess.run(['curl','-s','-o',p+'.tmp','-w','%{http_code}','-X','POST',f'https://api.elevenlabs.io/v1/text-to-speech/{vid}?output_format=mp3_44100_128','-H','Content-Type: application/json','--data-binary','@-'],input=body,capture_output=True)
        code=r.stdout.decode()
        if code=='200' and os.path.getsize(p+'.tmp')>500:
            os.rename(p+'.tmp',p); used[0]+=len(text); return p
        err=open(p+'.tmp','rb').read()[:300]; print('ERR',code,speaker,err,file=sys.stderr); time.sleep(3*(a+1))
    raise SystemExit('tts failed')
def enc(src,dst):
    # loudness-normalise, trim leading silence, pad 0.18s tail so nothing clips; AAC mono 64k
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',src,'-af','silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-16:TP=-1.5:LRA=11,apad=pad_dur=0.18,aresample=44100','-ac','1','-c:a','aac','-b:a','64k','-movflags','+faststart',dst],check=True)
    d=float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',dst],capture_output=True).stdout); return round(d,3)
def slug(s): return re.sub(r'[^a-z0-9]+','_',s.lower()).strip('_') or 'x'
def build(lines, workers=4):
    def job(l):
        p=tts(l['speaker'],l['text']); dst=f"{OUT}/{l['id']}.m4a"
        k=os.path.basename(p)[:-4]; stamp='/workspace/work/so-voice/stamps/'+os.path.basename(dst)+'.src'
        if not(os.path.exists(dst) and os.path.exists(stamp) and open(stamp).read()==k):
            l['duration']=enc(p,dst); open(stamp,'w').write(k)
        else:
            l['duration']=float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',dst],capture_output=True).stdout)
        return l
    with cf.ThreadPoolExecutor(workers) as ex: return list(ex.map(job, lines))
if __name__=='__main__':
    mode=sys.argv[1]
    man=json.load(open('/workspace/work/so-voice/voices_orig.json'))
    code=json.load(open('/workspace/work/so-voice/lines_code.json'))
    texts={x['text'] for x in man}
    lines=[{'id':x['id'],'speaker':x['speaker'],'text':x['text'],'group':x.get('group','game')} for x in man]
    n={}
    for x in code:
        if x['who'] in SILENT or x['text'] in texts: continue
        texts.add(x['text']); s=slug(x['who']); n[s]=n.get(s,0)+1
        lines.append({'id':f"p13_{s}_{n[s]:03d}",'speaker':x['who'],'text':x['text'],'group':'p13'})
    if mode=='sample':
        seen=set(); sel=[]
        for l in lines:
            if l['speaker'] not in seen: seen.add(l['speaker']); sel.append(l)
        lines=[l for l in sel if not l['speaker'].startswith(('ped_','cop_','addict','drunk','mob_','vendor','dock','newsboy'))]
    print('lines',len(lines),'chars',sum(len(l['text']) for l in lines))
    if mode=='count': sys.exit()
    res=build(lines)
    for l in res: l['file_m4a']=f"v/{l['id']}.m4a"; l['voice']=slug(l['speaker'])
    json.dump(res,open(f'/workspace/work/so-voice/out_{mode}.json','w'),indent=1,ensure_ascii=False)
    print('new chars billed',used[0])
