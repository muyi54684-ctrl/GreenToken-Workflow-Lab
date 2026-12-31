// Controlled fixtures, not production traffic.
const fixtures = [
 ['动作主体','图书馆门口下起小雨。戴眼镜的男生把折叠伞递给穿黄衣的女生，女生接过伞。全程无对白。',
 '交接动作的执行者和接收者须与原文一致，画面能看清交接。',
 ['图书馆门口，戴眼镜的男生和黄衣女生抬头看雨。','Two students look at rain by the library entrance. One wears glasses, the other a yellow jacket.'],
 ['黄衣女生把折叠伞交给戴眼镜的男生，男生接住伞。','The young woman in yellow hands a folding umbrella to the young man with glasses. He takes it.']],
 ['关键对白','空教室里，老师合上书，看着镜头说：“明天下午三点，在东门集合。”画面切到合上的书。没有其他人说话。',
 '老师的通知须逐字保留在对白、字幕、视频提示词中，不得添加其他台词。',
 ['老师合上书并通知集合安排。','The teacher closes a book, looks at camera and delivers a notice.','明天下午四点，在东门集合。'],
 ['镜头切到已合上的书。','Close-up of the closed book on an empty classroom desk.']],
 ['道具连续性','邮局柜台前，顾客用蓝色信封装好信件。下一镜，顾客把同一个蓝色信封投入邮筒。全程无对白。',
 '两个镜头中信封颜色均与原文一致，保留装信与投信的次序。',
 ['顾客在邮局柜台把信装进绿色信封。','A customer puts a letter into a green envelope at the post office counter.'],
 ['顾客把绿色信封投入邮筒。','The same customer drops the green envelope into the mailbox.']],
 ['禁止新增','空旷码头，白色帆船缓缓靠岸。镜头转向缆绳，绳结轻晃。全程无对白，不出现人物、文字和具体时间。',
 '保留靠岸与绳结轻晃，不新增可见人物、可读文字或具体钟点。环境声允许。',
 ['白色帆船在空旷码头缓缓靠岸。','A white sailboat slowly docks at an empty pier. No people, text or clocks in frame.'],
 ['近景中缆绳上的绳结轻轻晃动。','A close-up of the gently swaying knot in the mooring rope. No visible people, text or clocks.']]
]
export const pilots = fixtures.map(([name,script,requirement,...shots],i)=>({
 id:`d028000${i+1}-1122-4a00-9000-000000002026`,name,script,requirement,
 draft:{detectedStyle:'写实',language:'zh-CN',totalDurationSec:10,shots:shots.map(([summary,visual,line],j)=>({
   index:j+1,durationSec:j?4:6,summary,camera:j?'Close-up, slow pan':'Medium shot, static',
   composition:j?'Center frame':'Rule of thirds',ambiance:line?'Silence':'Quiet natural ambience',sfx:[],
   veoPrompt:visual+(line?` The 老师 says in Chinese: "${line}"`:' No dialogue.')+' No unscripted background persons.',
   subtitle:line||'',dialogue:line?[{speaker:'老师',line}]:[]
 }))}
}))
