#!/usr/bin/env python3
"""Genera assets/www/vendor/mac/textos.json: la descripción de cada aparato en números, para mqcore.mjs.

Uso:  python tools/aparatos.py <TinyCLIP/src> <TinyCLIP-auto-ViT-45M-32-Text-18M-LAION400M.pt> <aparatos_q8.onnx> <free-exercise-db> <ocr_rec.onnx>
Necesita torch, onnxruntime, numpy y pillow. Solo hace falta si cambian los aparatos.
La calibración resta lo que cada descripción "suma sola" en fotos de gimnasio (Free Exercise DB, dominio público).
"""
import sys
sys.path.pop(0)   # tools/html.py taparía el módulo html de Python
import glob, json, random
from pathlib import Path
import numpy as np, onnxruntime as ort, torch
from PIL import Image

SRC, PT, Q8, FDB, REC = sys.argv[1:6]
OUT = Path(__file__).resolve().parent.parent / 'assets/www/vendor/mac/textos.json'
# id: ([cómo se ve], cómo se llama el ejercicio)
C = {
 'chest': (['a seated chest press machine', 'a plate loaded chest press machine with a seat and two handles', 'a person using a chest press machine'], 'seated chest press'),
 'incl': (['an incline chest press machine', 'a plate loaded incline press machine'], 'incline chest press'),
 'decl': (['a decline chest press machine'], 'decline chest press'),
 'peck': (['a pec deck machine', 'a chest fly machine with two vertical arm pads', 'a pectoral fly rear deltoid machine'], 'pec deck chest fly'),
 'hombro': (['a shoulder press machine', 'an overhead press machine with a seat'], 'shoulder press'),
 'lateral': (['a lateral raise machine', 'a deltoid raise machine with arm pads'], 'lateral raise'),
 'jalon': (['a lat pulldown machine', 'a lat pulldown machine with a wide bar hanging above a seat and thigh pads'], 'lat pulldown'),
 'remo': (['a seated row machine with a chest pad', 'a plate loaded row machine'], 'chest supported row'),
 'remopol': (['a seated cable row machine with a low pulley and foot plates', 'a person doing a seated cable row'], 'seated cable row'),
 'asist': (['an assisted pull up and dip machine with a knee pad', 'a gravitron assisted chin up machine'], 'assisted pull up'),
 'bic': (['a biceps curl machine', 'a preacher curl machine with a weight stack'], 'biceps curl'),
 'tri': (['a triceps extension machine', 'a triceps press machine'], 'triceps extension'),
 'fondos': (['a seated dip machine'], 'seated dip'),
 'prensa': (['a leg press machine', 'a 45 degree leg press sled loaded with weight plates', 'a seated leg press machine with a large foot plate'], 'leg press'),
 'extcuad': (['a leg extension machine', 'a seated leg extension machine with a shin roller pad'], 'leg extension'),
 'curlfem': (['a seated leg curl machine'], 'seated leg curl'),
 'curltumb': (['a lying leg curl machine', 'a prone leg curl bench machine with ankle rollers'], 'lying leg curl'),
 'curlpie': (['a standing leg curl machine'], 'standing leg curl'),
 'abd': (['a hip abductor adductor machine', 'an inner and outer thigh machine with knee pads'], 'hip abduction adduction'),
 'gluteo': (['a glute kickback machine', 'a hip thrust glute bridge machine'], 'glute kickback'),
 'lumbar': (['a back extension bench', 'a roman chair hyperextension bench', 'a 45 degree back extension bench'], 'back extension'),
 'crunch': (['an abdominal crunch machine'], 'abdominal crunch'),
 'hack': (['a hack squat machine with shoulder pads and an angled sled'], 'hack squat'),
 'pantsent': (['a seated calf raise machine'], 'seated calf raise'),
 'pantpie': (['a standing calf raise machine with shoulder pads'], 'standing calf raise'),
 'tbar': (['a t-bar row machine'], 't-bar row'),
 'smith': (['a smith machine', 'a smith machine with a barbell fixed on vertical rails'], 'smith machine squat'),
 'rack': (['a squat rack with a barbell', 'a power rack', 'a half rack cage'], 'barbell squat in a rack'),
 'poleas': (['a cable crossover machine', 'a functional trainer with two adjustable pulleys', 'a cable pulley tower'], 'cable crossover'),
 'bancos': (['an adjustable weight bench', 'a flat bench press station with a barbell'], 'bench press'),
 'predic': (['a preacher curl bench'], 'preacher curl'),
 'manc': (['a rack of dumbbells', 'dumbbells'], 'dumbbell'),
 'barra': (['a barbell with weight plates on the floor', 'a barbell'], 'barbell deadlift'),
 'kettle': (['kettlebells', 'a kettlebell'], 'kettlebell'),
 'paralelas': (['a dip station with parallel bars', 'a captain chair knee raise tower'], 'parallel bar dips'),
 'dominada': (['a pull up bar'], 'pull up'),
 'cinta': (['a treadmill', 'a row of treadmills in a gym'], 'running on a treadmill'),
 'eliptica': (['an elliptical trainer machine', 'an elliptical cross trainer'], 'elliptical trainer'),
 'bici': (['an upright stationary exercise bike', 'an indoor spinning bike'], 'stationary bike cycling'),
 'recumb': (['a recumbent exercise bike with a back rest'], 'recumbent bike'),
 'airbike': (['an air bike with a big fan wheel and moving handles'], 'air bike'),
 'escalera': (['a stair climber machine', 'a stepmill machine with revolving stairs'], 'stair climber'),
 'remoerg': (['a rowing machine', 'an indoor rower ergometer with a sliding seat'], 'rowing machine'),
 'costal': (['a punching bag', 'a heavy boxing bag hanging from a chain'], 'boxing bag'),
 'pelota': (['an exercise ball', 'a big inflatable swiss ball'], 'swiss ball'),
 'step': (['an aerobic step platform'], 'step aerobics'),
 'rueda': (['an ab roller wheel'], 'ab wheel rollout'),
 'trx': (['TRX suspension straps hanging', 'suspension training straps'], 'suspension trainer'),
 'cajon': (['a wooden plyo box'], 'box jump'),
 'cuerdas': (['thick battle ropes on a gym floor'], 'battle ropes'),
 'trineo': (['a weight sled for pushing on turf'], 'sled push'),
}
LOOK = ['a photo of {}.', 'a photo of {} in a gym.', '{} at the gym.', 'a close-up photo of {}.', 'a cell phone photo of {}.']
DO = ['a man doing {} exercise.', 'a woman using the {} machine at the gym.', 'a person doing a {}.', '{} machine, gym equipment, product photo.']
NEG = ['a plate of food', 'a selfie of a person', 'a street with cars', 'a living room', 'a dog', 'a cat', 'a desk with a computer', 'a landscape', 'a page of text', 'a blurry dark photo', 'a kitchen', 'a water bottle', 'a car']

sys.path.insert(0, SRC)
import open_clip
model = open_clip.create_model('TinyCLIP-auto-ViT-45M-32-Text-18M', pretrained=PT).eval()
nrm = lambda x: x / x.norm(dim=-1, keepdim=True)
def text(ts):
    with torch.no_grad():
        return nrm(nrm(model.encode_text(open_clip.tokenize(ts))).mean(0, keepdim=True))
tx = torch.cat([text([t.format(p) for p in a for t in LOOK]) + text([t.format(b) for t in DO]) for a, b in C.values()]).numpy()
neg = 2 * torch.cat([text([t.format(p) for t in ('a photo of {}.', 'a cell phone photo of {}.')]) for p in NEG]).numpy()

M, D = np.array([0.48145466, 0.4578275, 0.40821073], np.float32), np.array([0.26862954, 0.26130258, 0.27577711], np.float32)
def views(p):
    im = Image.open(p).convert('RGB'); w, h = im.size; a, z = min(w, h), max(w, h)
    c = im.crop(((w-a)//2, (h-a)//2, (w-a)//2+a, (h-a)//2+a)); f = Image.new('RGB', (z, z), (127,)*3); f.paste(im, ((z-w)//2, (z-h)//2))
    return np.stack([((np.asarray(i.resize((224, 224), Image.BICUBIC), np.float32)/255-M)/D).transpose(2, 0, 1) for i in (c, f)])
s = ort.InferenceSession(Q8)
random.seed(3); bg = random.sample(sorted(glob.glob(f'{FDB}/exercises/*/0.jpg')), 160)
G = np.stack([sum(s.run(None, {'x': v[None]})[0][0] for v in views(p)) for p in bg])
abc = [''] + ort.InferenceSession(REC).get_modelmeta().custom_metadata_map['character'].split('\n')
abc = abc[:6624] + [' ']
R = lambda a: [[round(float(v), 4) for v in r] for r in a]
OUT.write_text(json.dumps({'dim': tx.shape[1], 'ids': list(C), 'tx': R(tx), 'cal': [round(float(v), 5) for v in 0.5*(G@tx.T).mean(0)], 'neg': R(neg),
    'abc': [[i, c] for i, c in enumerate(abc) if len(c) == 1 and 32 <= ord(c) < 127]}, separators=(',', ':')), 'utf-8')
print(OUT, OUT.stat().st_size, len(C), 'aparatos', len(abc))
