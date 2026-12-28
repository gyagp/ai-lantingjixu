from pathlib import Path
import os,sys,json,time,io,re,wave
import azure.cognitiveservices.speech as az
from concurrent.futures import ThreadPoolExecutor
Path('work/man').mkdir(exist_ok=True,parents=True)
cfg=az.SpeechConfig(subscription=os.environ['SPEECH_KEY'],region=os.getenv('SPEECH_REGION','japaneast'))
cfg.set_speech_synthesis_output_format(az.SpeechSynthesisOutputFormat.Riff24Khz16BitMonoPcm)
lines=Path('poem.txt').read_text(encoding='utf8').splitlines()
pron={'癸丑':'gui3 chou3','会稽':'kuai4 ji1','修禊':'xiu1 xi4','少长':'shao4 zhang3','激湍':'ji1 tuan1','流觞':'liu2 shang1','曲水':'qu1 shui3','一觞':'yi4 shang1','管弦':'guan3 xian2','骋怀':'cheng3 huai2','乐也':'le4 ye3','夫人':'fu2 ren2','形骸':'xing2 hai2','趣舍':'qu3 she3','系之':'xi4 zhi1','兴怀':'xing1 huai2','兴感':'xing1 gan3','一契':'yi2 qi4','嗟悼':'jie1 dao4','彭殇':'peng2 shang1','悲夫':'bei1 fu2','已为':'yi3 wei2','为虚':'wei2 xu1','为妄':'wei2 wang4'}
pron.update({'于尽':'yu2 jin4','俯仰':'fu3 yang3','骋怀':'cheng3 huai2','相与':'xiang1 yu3','一室':'yi2 shi4','一世':'yi2 shi4','为流':'wei2 liu2','一咏':'yi4 yong3'})
def create(i):
    path=Path(f'work/man/{i:02d}')
    if path.with_suffix('.json').exists():return
    sentence=lines[i-1]
    for word,p in pron.items():
        ph=' '.join(x[:-1]+' '+x[-1] for x in p.split())
        sentence=sentence.replace(word,f'<phoneme alphabet="sapi" ph="{ph}">{word}</phoneme>')
    rate=-41 if i<14 else -42 if i<20 else -45
    if i in (26,33,36): rate=-48
    pitch=0 if i<=13 else -2 if i<20 or i>=34 else -5
    style='narration-relaxed' if i<=13 or i>=34 else 'documentary-narration'
    if i in (21,25,26,29,33): style='sad'
    body=f"""<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="zh-CN"><voice name="zh-CN-YunjianNeural"><mstts:express-as style="{style}" styledegree="0.85"><prosody rate="{rate}%" pitch="{pitch}%">{sentence}</prosody></mstts:express-as></voice></speak>"""
    synth=az.SpeechSynthesizer(speech_config=cfg,audio_config=None)
    marks=[]
    def boundary(e):marks.append([e.text,round(e.audio_offset/1e7,4),round(e.duration.total_seconds(),4)])
    synth.synthesis_word_boundary.connect(boundary)
    r=synth.speak_ssml_async(body).get()
    if r.reason!=az.ResultReason.SynthesizingAudioCompleted: raise ValueError(r.cancellation_details.error_details)
    print(i,marks,flush=True)
    path.with_suffix('.wav').write_bytes(r.audio_data)
    path.with_suffix('.json').write_text(json.dumps(marks,ensure_ascii=False),encoding='utf8')
if __name__=='__main__':
    with ThreadPoolExecutor(3) as pool:list(pool.map(create,map(int,sys.argv[1:]) if sys.argv[1:] else range(1,len(lines)+1)))
