// Native estate illustrations. The outdoor scenes are painted
// separately (the pixels of the surrounding woods differ), so subtraction
// against the empty meadow would leave fences and an opaque fringe. Trace
// the outlines in source coordinates instead. The origin is the midpoint
// of the foundation, *not* the centre of the cropped image.
const estates={
 cart:{
  image:'farm',w:2,d:2,scale:1.12,cx:146,cy:332,roof:293,
  rect:[111,287,72,62],
  contour:'M119 310L123 305 130 301 156 294 161 294 175 303 175 307 173 309 173 329 171 331 165 331 163 338 157 342 151 341 147 338 138 338 132 335 124 337 121 335Z',
  shadow:'M119 333L142 325 172 327 170 335 153 342 129 338Z'
 },
 field:{
  image:'farm',w:5,d:5,scale:.75,cx:460,cy:258,roof:196,
  rect:[346,188,228,130],
  contour:`M354 259L370 250 375 246 384 243 391 239 400 236 405 226
   409 217 415 219 419 211 425 217 431 210 437 211 441 202 447 206
   453 196 458 204 463 197 468 204 473 201 477 206 482 204 487 208
   490 217 495 215 500 222 506 221 513 230 519 229 525 237 535 238
   546 248 551 250 566 258 462 310Z`,
  shadow:'M354 259L464 208 566 258 462 309Z'
 },
 well:{
  image:'farm',w:2,d:2,scale:1,cx:536,cy:145,roof:96,
  rect:[499,90,74,82],
  contour:`M508 119L511 116 514 113 515 110 518 109 520 106
   543 96 546 96 552 101 559 108 564 115 564 117 560 120
   558 120 558 125 556 125 556 136 558 137 561 140 562 142
   561 144 561 155 559 159 557 160 546 160 544 162 529 162
   526 160 520 160 515 158 511 155 512 153 512 145 511 144
   511 141 512 141 512 138 512 135 515 135 516 134 516 130
   517 130 517 125 510 123 509 122Z
   M523 126L526 126 526 128 523 128Z
   M538 130L541 130 544 128 548 127 550 127 550 133
   544 133 540 132 540 133 538 132Z`,
  shadow:'M512 151L525 144 560 145 560 156 551 161 530 163 512 157Z'
 },
 cottage:{
  image:'cabin',w:4,d:3,scale:.54,cx:428,cy:428,roof:155,
  rect:[216,132,436,404],
  contour:`M255 342L255 335 267 325 268 322 275 316 272 312 273 308 283 298
   287 298 292 295 299 298 301 292 295 290 292 286 292 280 296 275
   319 258 322 254 329 251 333 245 339 246 344 241 349 246 364 236
   366 231 377 224 388 221 389 218 396 216 396 188 391 186 391 170
   393 168 423 155 427 155 454 169 454 185 451 189 451 194
   456 193 460 190 466 190 470 192 473 189 479 189 482 192 486 189
   493 190 494 194 502 194 505 198 511 197 514 202 520 204
   528 209 531 214 528 218 532 228 542 233 547 233 550 236
   555 238 559 242 557 245 561 249 560 251 571 261 575 261
   578 265 583 264 585 268 591 268 594 272 592 278
   607 292 607 301 602 307 598 308 596 317 580 327 580 348
   588 351 597 357 604 359 609 364 609 373 606 377 610 383
   609 390 607 394 611 403 611 411 606 417 597 418 593 423 587 425
   580 425 579 433 574 435 570 441 565 443 560 443 554 449
   547 449 544 451 534 451 529 456 518 456 480 470 477 476 471 479
   464 478 457 483 452 485 448 484 441 487 436 489 429 489
   423 494 417 496 405 495 401 499 390 501 380 499 378 496
   371 497 366 501 360 500 355 503 350 499 343 500 336 498
   326 498 315 494 310 490 307 480 306 472 296 468 293 470 283 463
   285 457 278 455 276 447 278 381 274 380 269 385 267 380
   270 376 266 372 272 368 275 368 277 358 271 362 266 363 261 360
   259 354 261 346Z`,
  shadow:'M275 446L455 376 586 416 583 431 403 505 333 501 307 485 273 466Z'
 },
 inn:{
  image:'hall',w:5,d:4,scale:.365,cx:374,cy:400,roof:19,
  rect:[68,-16,678,574],
  contour:`M106 248L107 239 121 225 126 223 126 216 144 198
   148 191 153 190 154 183 160 178 164 178 165 171 173 163 178 157
   185 151 188 151 188 145 204 131 207 125 213 124 217 116 222 112
   230 104 240 100 247 100 252 96 259 92 267 92 271 87 277 88 283 83
   291 85 296 81 303 81 307 76 314 78 319 74 326 75 331 73
   331 52 327 49 327 34 360 19 390 33 390 49 386 52 388 57
   398 51 406 51 410 48 415 49 420 44 426 45 432 40 438 42 444 37
   450 39 457 34 464 35 471 30 477 32 481 29 489 36 495 35
   503 40 508 39 514 45 521 50 521 55 534 62 547 73 546 80
   557 87 571 99 570 105 584 114 593 121 594 127 600 134 612 145
   614 154 625 162 633 173 631 181 637 185 643 192 650 201 649 210
   664 229 664 239 660 245 653 248 651 257 700 297 700 310
   695 313 695 367 692 375 686 371 686 314 680 317 675 321
   667 321 666 337 677 343 680 362 684 375 681 386 674 390
   655 391 651 395 641 395 634 400 627 401 630 407 623 414
   618 415 617 422 608 426 602 426 597 431 588 432 580 431
   574 437 571 441 563 445 556 445 549 450 540 453 533 452
   526 457 516 456 472 471 469 477 464 481 456 479 452 484 443 486
   438 485 430 486 425 492 415 493 407 496 402 497 398 501
   388 501 379 503 375 505 364 505 357 502 351 502 347 508
   341 505 336 509 330 504 324 505 321 496 310 497 298 498
   285 495 276 487 273 471 264 468 260 469 254 463 248 461 245 454
   239 457 228 459 219 458 213 450 209 446 199 443 191 441 187 435
   182 440 176 436 167 440 162 437 154 440 150 436 143 435 146 428
   144 423 150 418 148 411 155 407 152 401 159 401 159 258
   130 266 124 263 121 253 115 254Z`,
  shadow:'M153 402L407 327 700 371 689 387 375 508 283 501 144 440Z'
 },
 shop:{
  image:'tree',w:4,d:3,scale:.304,cx:328,cy:375,roof:-146,
  rect:[-36,-180,790,758],
  contour:`M104 4L181 0 301 3 456 2 560 0 617 3 648 41
   631 60 623 76 610 86 607 99 597 109 575 115 556 118
   541 130 542 141 530 155 519 175 508 186 511 212 525 242
   543 255 552 268 560 265 563 270 574 265 584 267 586 273
   593 276 599 282 594 286 602 294 614 302 622 305 632 315
   635 332 643 333 649 343 648 355 658 364 655 369 668 387
   664 391 648 391 640 395 624 391 620 400 625 415 622 422
   616 423 610 422 599 430 593 433 588 427 581 433 572 425
   562 430 553 436 547 436 543 430 536 434 530 426 521 427
   515 424 449 458 440 454 433 457 424 451 418 451 411 447
   403 454 397 449 390 450 393 455 385 452 380 458 373 457
   365 461 359 457 351 461 340 458 329 461 317 460 314 465
   321 474 329 474 335 484 342 486 345 498 339 501 330 499
   331 506 327 511 321 506 315 516 299 521 294 518 285 524
   269 530 259 531 247 533 238 529 228 532 217 529 208 523
   200 525 196 518 186 520 180 515 177 506 171 509 165 501
   159 507 148 502 145 494 137 495 141 489 123 484 121 472
   114 472 111 466 119 458 125 440 124 431 112 423 108 416
   98 420 97 409 89 406 88 394 78 390 72 373 67 372
   65 359 57 347 53 331 43 317 55 306 66 289 79 281 83 262
   96 247 107 229 117 212 99 199 91 190 80 168 71 151
   69 118 75 88 61 68 61 36Z
   M497 202Q504 184 522 173Q543 139 563 155Q584 174 565 184Q547 190 549 173
   Q550 166 557 168L559 172Q554 170 554 176Q561 185 566 174
   Q570 159 554 156Q543 156 529 175Q518 181 511 200L508 208Z
   M558 183L564 183 565 194 578 202 578 208Q592 222 576 236L576 242
   564 247 561 253 555 247 545 242 545 236Q531 226 545 206L545 202 557 193Z`,
  shadow:'M61 358L350 282 673 391 599 437 438 457 329 470 312 518 243 538 128 484Z'
 }
}

// The tree house reaches the top edge of the asset. Round out its crown
// using the foreground oak at the bottom of the original, empty meadow.
const crown=`M947 923L947 916 950 905 946 898 955 882 967 874
 978 874 974 860 983 855 979 849 991 840 1000 840 1002 832 1015 840
 1028 833 1023 825 1030 823 1028 817 1036 816 1036 809 1051 813
 1055 804 1061 806 1067 798 1076 799 1083 807 1097 798 1112 802 1124 824
 1136 815 1148 816 1152 829 1164 824 1170 828 1166 836 1178 841
 1177 848 1184 857 1196 863 1200 857 1209 863 1216 864 1226 871
 1235 880 1232 887 1239 891 1233 902 1245 905 1254 917 1255 929
 1244 937 1243 947 1235 952 1228 949 1222 954 1215 963 1201 964
 1197 974 1189 970 1185 983 1174 982 1169 986 1158 979 1149 985
 1142 975 1130 976 1118 970 1104 972 1095 964 1091 950 1080 955
 1075 950 1063 954 1054 950 1042 961 1034 955 1028 959 1015 952
 1008 955 1002 943 992 942 984 946 978 940 967 942 959 934 959 923Z`
export function foliage(g,image,x,y,k){
 g.save()
 g.translate(x,y)
 g.scale(k,Math.abs(k))
 g.translate(-1100,-798)
 g.clip(new Path2D(crown))
 g.drawImage(image,0,0)
 g.restore()
}

// Swap the cool slate and warm timber separately. Keep the luminance
// variations within each material, including the mortar and window trim.
const palettes=[
 null,
 [[.36,1.22,1.12],[1.18,.86,.72]],
 [[1.43,.78,.54],[.93,.82,1.24]]
]
function recolor(g,variant,tint){
 const image=g.getImageData(0,0,g.canvas.width,g.canvas.height),pixels=image.data
 const colors=palettes[variant]
 const glaze=tint&&[1,3,5].map(n=>parseInt(tint.slice(n,n+2),16)/170)
 for(let i=0;i<pixels.length;i+=4){
  if(!pixels[i+3])continue
  const r=pixels[i],b=pixels[i+2],green=pixels[i+1],light=r*.27+green*.6+b*.13
  const slate=b-r>12&&b>=green
  const wood=r-green>14&&green>=b-8&&r<232
  const material=colors&&(slate?colors[0]:wood?colors[1]:null)
  if(!material&&!glaze)continue
  const mix=slate?.8:.53
  for(let j=0;j<3;j++){
   const value=material?pixels[i+j]*(1-mix)+light*material[j]*mix:pixels[i+j]
   pixels[i+j]=glaze?value*.55+light*glaze[j]*.45:value
  }
 }
 g.putImageData(image,0,0)
}

function bake(spec,art,flip,variant,tint){
 const {image,cy,cx,scale,rect:[x,y,w,h]}=spec
 const canvas=(w,h)=>{
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c
 }
 const dest=canvas(w,h),g=dest.getContext('2d')
 if(flip){g.translate(w,0);g.scale(-1,1)}
 g.translate(-x,-y)
 g.save()
 g.clip(new Path2D(spec.contour),image==='farm'?'evenodd':'nonzero')
 g.drawImage(art[image],0,0)
 g.restore()
 if(image==='tree'){
  foliage(g,art.plains,174,-83,.98)
  foliage(g,art.plains,549,-87,-.89)
  foliage(g,art.plains,352,-146,1.23)
 }
 if(variant||tint)recolor(g,variant,tint)
 // Picking uses the silhouette at world resolution, before shadows are
 // applied. Ground at the corners of the crop remains clickable.
 const width=Math.round(w*scale),height=Math.round(h*scale)
 const pick=canvas(width,height).getContext('2d')
 pick.imageSmoothingQuality='high'
 pick.drawImage(dest,0,0,width,height)
 const alpha=pick.getImageData(0,0,width,height).data
 const buf=new Uint8Array(width*height)
 for(let i=0;i<buf.length;i++)buf[i]=alpha[4*i+3]>80?1:0

 g.globalCompositeOperation='destination-over'
 g.fillStyle='#28162366'
 const softness=image==='farm'?.2:1
 g.filter='blur('+4*softness+'px)'
 const shadow=new Path2D(spec.shadow)
 g.fill(shadow)
 g.translate(9*softness,6*softness)
 g.fillStyle='#33233355'
 g.filter='blur('+11*softness+'px)'
 g.fill(shadow)
 // compose() anchors each model on the far corner of the grid footprint.
 const a=flip?spec.d:spec.w,b=flip?spec.w:spec.d
 const ax=Math.round((flip?x+w-cx:cx-x)*width/w)-(a-b)*8
 const ay=Math.round((cy-y)*height/h)-(a+b)*4
 return {dest,width,height,ax,ay,top:ay-Math.round((spec.roof-y)*height/h),buf,sprite:true}
}

const spriteCache=new WeakMap()
// The paintings have two mirrored front views. Section cuts require the
// geometric model because the interior is occluded in the exterior sprite.
export function estateSprite(o,angle=0,art){
 if(!Object.hasOwn(estates,o.kind)||o.slice)return null
 const spec=estates[o.kind],image=art?.[spec.image]
 if(!image||(spec.image==='tree'&&!art.plains))return null
 let cache=spriteCache.get(image)
 if(!cache){cache=new Map();spriteCache.set(image,cache)}
 const flip=((o.r||0)+angle)&1
 const key=o.kind+'/'+flip+'/'+(o.v||0)+'/'+(o.tint||'')
 if(!cache.has(key)){
  // Changing the colour picker continuously must not retain every canvas.
  if(cache.size>=10)cache.delete(cache.keys().next().value)
  cache.set(key,bake(spec,art,flip,o.v,o.tint))
 }
 return cache.get(key)
}
