import { z } from 'zod'
import type { Visual } from '../shared/schema.ts'

const Row = z
  .strictObject({
    label: z.string().max(24),
    cells: z.array(z.string().min(1).max(10)).min(1).max(12),
    focus: z.array(z.number().int().min(1)).optional(),
    color: z.enum(['mint', 'gold', 'coral', 'blue', 'violet']).optional(),
  })
  .refine(
    (row) => row.focus?.every((index) => index <= row.cells.length) ?? true,
    'Focus must refer to a cell',
  )

export const Board = z.strictObject({
  headline: z.string().min(1).max(62),
  rows: z.array(Row).min(1).max(4),
  note: z.string().max(90).optional(),
  indexed: z.boolean().optional(),
})
export type Board = z.infer<typeof Board>

/** Compile bounded data into a program executed only by the motion sandbox. */
export function boardVisual(board: Board, previous?: Board): Visual {
  const current = Board.parse(board)
  const prior = previous ? Board.parse(previous) : undefined
  const source = `
const board=${JSON.stringify(current)}, previous=${JSON.stringify(prior ?? null)};
const count=Math.max(...board.rows.map(r=>r.cells.length));
const left=410, right=1500, step=(right-left)/count;
const rowStep=Math.min(135, 440/board.rows.length), top=460-rowStep*(board.rows.length-1)/2;
function wrap(value,limit){
  const lines=[]; let rest=value;
  while(rest.length>limit){let n=rest.lastIndexOf(" ",limit); if(n<limit/2)n=limit; lines.push(rest.slice(0,n)); rest=rest.slice(n).trimStart();}
  if(rest)lines.push(rest); return lines;
}
const titles=wrap(board.headline,38), titleSize=titles.length>1?47:Math.min(68,2000/board.headline.length);
titles.forEach((part,i)=>text(part,120,85+i*54,titleSize,"ink",1,"left","serif"));
line(120,175,220,175,"mint",4,.85);
if(board.note) wrap(board.note,65).forEach((part,i)=>text(part,120,785+i*34,28,"soft",1,"left"));
const reveal=win(0,0.22,p);
if(board.indexed) for(let i=0;i<count;i++) text(String(i+1),left+step*(i+.5),top-rowStep*.48, Math.min(27,step*.32),"soft",.85,"center","mono");
board.rows.forEach((row,r)=>{
  const y=top+r*rowStep, tone=row.color||"mint", old=previous&&previous.rows[r];
  if(row.label) text(row.label,365,y,Math.min(37, 490/Math.max(1,row.label.length)),"ink",1,"right");
  row.cells.forEach((value,i)=>{
    const x=left+step*(i+.5), focus=(row.focus||[]).includes(i+1), was=old&&(old.focus||[]).includes(i+1);
    const same=old&&old.cells[i]===value;
    const emphasis=focus?(was?1:win(i*.008,.17+i*.008,p)):0;
    const w=Math.max(20,step-8), h=Math.min(82,rowStep*.66);
    rect(x-w/2,y-h/2,w,h,focus?tone:"soft",focus?.08+.18*emphasis:.07,12);
    if(focus){
      line(x-w*.32,y+h*.44,x-w*.32+w*.64*emphasis,y+h*.44,tone,4,.9);
    }
    const split=value.length>6 && step<130;
    const parts=split?[value.slice(0,Math.ceil(value.length/2)),value.slice(Math.ceil(value.length/2))]:[value];
    const size=Math.max(16,Math.min(58,step*.52, (step-14)*1.5/Math.max(...parts.map(v=>v.length))));
    const change=old && !same ? (1-reveal)*12 : 0;
    parts.forEach((part,j)=>text(part,x,y+change+(j-(parts.length-1)/2)*size*.9,size,focus?tone:"ink",same?1:.72+.28*reveal,"center","mono"));
  });
});`
  return {
    kind: 'motion',
    headline: current.headline,
    ...(current.note ? { note: current.note } : {}),
    range: [0, 1],
    program: { source, formulas: {} },
  }
}
