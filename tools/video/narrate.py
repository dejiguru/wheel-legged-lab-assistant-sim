"""Speaks script.json with the free Piper voice "Joe" (CC0) into voice/<id>.wav. Offline; needs only numpy and onnxruntime.
The sounds of every word are listed below, so a new word in the script must be added here first."""
import ctypes, json, pathlib, re, sys, unicodedata, wave
for _d in ('msvcp140', 'msvcp140_1'):      # Microsoft files that onnxruntime needs and this PC lacks in System32
    _p = pathlib.Path(__file__).resolve().parent / f'voice_joe/{_d}.dll'
    if _p.exists(): ctypes.WinDLL(str(_p))
import numpy as np, onnxruntime as ort
HERE = pathlib.Path(__file__).resolve().parent
SAY = dict(x.split("=") for x in """
a=ɐ adedeji=ˌɑːdeɪdˈeɪdʒiː again=ɐɡˈɛn all=ˈɔːl always=ˈɔːlweɪz am=æm and=ænd around=ɚɹˈaʊnd back=bˈæk balance=bˈæləns be=biː bend=bˈɛnd
body=bˈɑːdi both=bˈoʊθ broom=bɹˈuːm built=bˈɪlt but=bˌʌt by=baɪ cables=kˈeɪbəlz can=kæn cannot=kˈænɑːt carrying=kˈæɹiɪŋ catch=kˈætʃ change=tʃˈeɪndʒ
changes=tʃˈeɪndʒᵻz changing=tʃˈeɪndʒɪŋ climb=klˈaɪm coming=kˈʌmɪŋ corner=kˈɔːɹnɚ cross=kɹˈɔs crouch=kɹˈaʊtʃ dance=dˈæns degree=dᵻɡɹˈiː degrees=dᵻɡɹˈiːz
design=dᵻzˈaɪn down=dˈaʊn drive=dɹˈaɪv early=ˈɜːli even=ˈiːvən every=ˈɛvɹi fall=fˈɔːl far=fˈɑːɹ feel=fˈiːl feels=fˈiːlz fifteen=fˈɪftiːn fifty=fˈɪfti
files=fˈaɪlz final=fˈaɪnəl first=fˈɜːst five=fˈaɪv flat=flˈæt floor=flˈɔːɹ fold=fˈoʊld for=fɔːɹ frames=fɹˈeɪmz from=fɹʌm get=ɡɛt going=ɡˌoʊɪŋ
grams=ɡɹˈæmz ground=ɡɹˈaʊnd hand=hˈænd hard=hˈɑːɹd have=hæv hello=həlˈoʊ here=hˈɪɹ higher=hˈaɪɚ hill=hˈɪl his=hɪz how=hˌaʊ hundred=hˈʌndɹəd i=aɪ if=ɪf
in=ɪn into=ˌɪntʊ is=ɪz it=ɪt keep=kˈiːp knock=nˈɑːk lean=lˈiːn left=lˈɛft leg=lˈɛɡ legs=lˈɛɡz leo=lˈiːoʊ level=lˈɛvəl lie=lˈaɪ lift=lˈɪft like=lˈaɪk
low=lˈoʊ made=mˌeɪd me=mˌiː motors=mˈoʊɾɚz moves=mˈuːvz my=maɪ myself=maɪsˈɛlf network=nˈɛtwɜːk neural=nˈʊɹəl next=nˈɛkst nobody=nˈoʊbədi now=nˈaʊ of=ʌv
on=ɔn one=wˈʌn other=ˈʌðɚ over=ˌoʊvɚ pick=pˈɪk power=pˈaʊɚ project=pɹˈɑːdʒɛkt push=pˈʊʃ real=ɹˈiːəl right=ɹˈaɪt robot=ɹˈoʊbɑːt roll=ɹˈoʊl rough=ɹˈʌf
run=ɹˈʌn second=sˈɛkənd sensor=sˈɛnsɚ short=ʃˈɔːɹt sides=sˈaɪdz sideways=sˈaɪdweɪz simulation=sˌɪmjʊlˈeɪʃən skids=skˈɪdz small=smˈɔːl so=sˌoʊ speed=spˈiːd
spot=spˈɑːt stand=stˈænd standing=stˈændɪŋ starting=stˈɑːɹɾɪŋ stay=stˈeɪ stays=stˈeɪz steep=stˈiːp step=stˈɛp stop=stˈɑːp straighten=stɹˈeɪtən take=tˈeɪk
tall=tˈɔːl techs=tˈɛks ten=tˈɛn that=ðæt the=ðə them=ðˌɛm then=ðˈɛn these=ðiːz they=ðeɪ this=ðɪs three=θɹˈiː times=tˈaɪmz to=tə told=tˈoʊld too=tˈuː
turn=tˈɜːn two=tˈuː under=ˌʌndɚ up=ˈʌp very=vˈɛɹi wheel=wˈiːl wheels=wˈiːlz when=wˌɛn why=wˈaɪ with=wɪð without=wɪðˌaʊt world=wˈɜːld year=jˈɪɹ yes=jˈɛs you=juː your=jʊɹ
""".split())
cfg = json.loads((HERE / "voice_joe/joe.json").read_text(encoding="utf-8")); ids, rate = cfg["phoneme_id_map"], cfg["audio"]["sample_rate"]
scenes = json.loads((HERE / "script.json").read_text(encoding="utf-8"))["scenes"]
words = {w for s in scenes for w in re.findall(r"[a-z']+", s["say"].lower())}
if words - SAY.keys(): sys.exit(f"add the sounds of: {sorted(words - SAY.keys())}")
o = ort.SessionOptions(); o.intra_op_num_threads = 2
net = ort.InferenceSession(str(HERE / "voice_joe/joe.onnx"), o, providers=["CPUExecutionProvider"])


def speak(sentence):
    ph = unicodedata.normalize("NFD", re.sub(r"[a-z']+", lambda m: SAY[m[0]], sentence.lower()).replace("ðə ˈʌ", "ði ˈʌ"))
    lost = {c for c in ph if c not in ids}
    if lost: sys.exit(f"the voice has no sound for {lost} in: {sentence}")
    x = [ids["^"][0], ids["_"][0]]
    for c in ph: x += [ids[c][0], ids["_"][0]]
    x.append(ids["$"][0])
    a = net.run(None, {"input": np.array([x], np.int64), "input_lengths": np.array([len(x)], np.int64), "scales": np.array([.5, 1.05, .333], np.float32)})[0].squeeze()
    return a / max(.01, np.abs(a).max()) * .85


out = HERE / "voice"; out.mkdir(exist_ok=True); total = 0; gap = np.zeros(int(rate * .28), np.float32)
for s in scenes:
    parts = [y for z in re.findall(r"[^.!?]+[.!?]", s["say"]) for y in (speak(z.strip()), gap)][:-1]; a = np.concatenate(parts)
    with wave.open(str(out / f"{s['id']}.wav"), "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes((a * 32767).astype("<i2").tobytes())
    total += len(a) / rate; print(f"{s['id']:<9}{len(a) / rate:5.1f} s")
print(f"total {total:.0f} s")
