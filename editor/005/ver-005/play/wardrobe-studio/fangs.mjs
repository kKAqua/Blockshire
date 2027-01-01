// MOUTH-08 · Twin Fangs. Keep the posed Flat lip's center and tint.
// Widen the line by one pixel on each end and lift it one row, so the
// two ivory tips sit below the corners and clear the chin.
export function twinFangs(flat){
 const lip=flat.findIndex(Boolean)
 const mouth=Array(flat.length)
 if(lip<0)return mouth
 const left=lip-32-1
 mouth.fill(flat[lip],left,left+4)
 mouth[left+32]=mouth[left+35]='#fffefa'
 return mouth
}
