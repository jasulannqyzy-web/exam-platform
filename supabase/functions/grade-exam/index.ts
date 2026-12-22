import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors() });
  try {
    const { ticket, answers } = await req.json();
    const rubric = `Бағалау критерийлері (PDF-тегі ресми критерийлер):
1-деңгей, 20 балл: заңның атауы мен бап нөмірі 5; ұғым/бап мазмұнын толық ашу 10; заң терминдері және жүйелі сауатты баяндау 5. Деңгейлік бағдар: 18-20 толық әрі дәл; 12-17 негізгі мазмұн бар, кейбір кемшілік; 5-11 жалпы сипаттама, бапсыз; 0-4 сәйкес емес/жоқ.
2-деңгей, 30 балл: салыстырылатын нормаларды дұрыс таңдау 8; логикалық толық салыстыру, ортақ және айырмашылық белгілері 12; практикалық мысал/кесте/сызба 5; жеке қорытынды 5. Деңгейлік бағдар: 26-30 жан-жақты; 18-25 кейбір олқылық; 8-17 салыстыру әлсіз; 0-7 баптарды көшіру/сәйкес емес.
3-деңгей, 50 балл: құқықтық мәселені анықтау 10; тиісті баптарды көрсету 10; нормаларды фактілерге қолданып заңдылықты дәлелдеу 15; нақты негізделген шешім 10; балама шешім/практика/шаралар 5. Деңгейлік бағдар: 44-50 толық талдау; 30-43 дұрыс мәселе мен шешім, кейбір олқылық; 15-29 әлсіз талдау; 0-14 мәселе/бап жоқ не сәйкес емес.`;
    const prompt = `Сен Қазақстан құқығы бойынша емтихан жауаптарын бағалайтын әділ бағалаушысың. Жауапты тек сұраққа сәйкестігі, құқықтық дәлдігі және берілген критерий бойынша бағала. Студент келтірмеген заң баптарын ойдан шығарма; құқық нормасының қолданыстағы редакциясын нақты білмесең, бап нөмірін тексеруді қажет деп белгіле. Жауаптың ұзындығына емес, мазмұнына мән бер. Әр сұрақ үшін score (0..max), feedback және criteria_breakdown қайтар. Жалпы баллды есепте. Тек JSON қайтар: {"items":[{"score":0,"feedback":"...","criteria_breakdown":[{"criterion":"...","score":0,"max":0}]}],"total_score":0,"review_note":"AI бағасы алдын ала; оқытушы тексеруі ұсынылады"}.
${rubric}
ТАПСЫРМА: ${JSON.stringify(ticket)}
ЖАУАПТАР: ${JSON.stringify(answers)}`;
    const apiKey = Deno.env.get("OPENAI_API_KEY");
    if (!apiKey) throw new Error("OPENAI_API_KEY secret орнатылмаған");
    const response = await fetch("https://api.openai.com/v1/chat/completions", { method:"POST", headers:{"Authorization":`Bearer ${apiKey}`,"Content-Type":"application/json"}, body:JSON.stringify({model:"gpt-4.1-mini",temperature:0,response_format:{type:"json_object"},messages:[{role:"system",content:"Return valid JSON only."},{role:"user",content:prompt}]}) });
    if (!response.ok) throw new Error(await response.text());
    const data = await response.json(); const result = JSON.parse(data.choices[0].message.content);
    return new Response(JSON.stringify(result), { headers:{...cors(),"Content-Type":"application/json"} });
  } catch (e) { return new Response(JSON.stringify({error:String(e)}), {status:500,headers:{...cors(),"Content-Type":"application/json"}}); }
});
function cors(){return {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};}
