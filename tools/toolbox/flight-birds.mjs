// Body layers traced from the three Genesis turnaround views. Remove only the
// folded feathers; fill in the flank, rump and tail hidden behind each wing.
const mango = {
  k:'#270c34', s:'#3b0c38', d:'#762f28', b:'#b75f23', o:'#e78622', a:'#f69e25',
  y:'#fcb327', h:'#fed835', t:'#f6c834', w:'#6b3f60', p:'#855977'
}
const coral = {
  k:'#2c072a', d:'#8d1a4c', s:'#b22952', r:'#dd4049', h:'#f85b4a', p:'#f65b70',
  m:'#fb7361', a:'#e17161', c:'#fb8f6d', t:'#b58842', y:'#fcd448', o:'#fbb245'
}
const aurora = {
  k:'#19072d', d:'#2b104f', f:'#381d6e', m:'#4b2f90', p:'#613da2', s:'#6c4bb7',
  l:'#ab73e1', h:'#c394e9', w:'#e4d0f6', y:'#f5c844', a:'#f1ac33', b:'#bc7d32'
}

export function birdBody(id,v,standing,drop){
  const ink=id===7?mango:id===9?coral:aurora
  const cel=standing.slice()
  function stamp(x,y,rows,dir=1){
    for(const row of rows){
      for(let i=0;i<row.length;i++)if(row[i]!==' ')cel[64*y+x+dir*i]=row[i]==='.'?null:ink[row[i]]
      y++
    }
  }
  function clear(x,y,w,h){
    for(let j=y;j<y+h;j++)cel.fill(null,j*64+x,j*64+x+w)
  }
  // Start at the visible edge of the newly exposed body. Keep the original
  // centreline, e.g. the owl's breast markings and the phoenix's blue gem.
  function flank(y,rows,mirror){
    for(const [x,strip] of rows){
      clear(0,y,x,1)
      stamp(x,y,[strip])
      if(mirror){
        clear(mirror-x+1,y,63-mirror+x,1)
        stamp(mirror-x,y,[strip],-1)
      }
      y++
    }
  }
  // The two toes curl over each other and fold into the plumage. The rear
  // pair is always rendered behind the fan of tail feathers.
  function talons(x,y,span,open,closed){
    const shift=drop===3?1:0
    const rows=drop===3?closed:open
    stamp(x+shift,y,rows)
    stamp(x+span-shift,y,rows,-1)
  }
  if(id===7){
    if(v===0){
      flank(38,[
        [17,'kboyy'],[18,'kbooa'],[18,'kbayy'],[17,'kbayyh'],
        [17,'koyyhh'],[17,'koyyhh'],[17,'kaayyh'],[17,'koayyy'],
        [17,'kboaa'],[18,'kooa'],[18,'kboa'],[19,'kbo'],
        [20,'kbo'],[21,'kbo'],[22,'k'],[23,'k']
      ],63)
      if(drop>1){
        clear(21,53,22,6)
        stamp(23,53,['kkddskskkkkksddkkk'])
        talons(23,54,17,['kwppwk','kpspwk','.k.kk'],['kwpwk','kwkwk','.kkk'])
      }
    }else if(v===1){
      // The gold tail under the parrot's blue flight feathers.
      flank(38,[
        [22,'kboyyyyyh'],[22,'kboayyyhhhhhh'],[22,'kbaayyyyyhhhhhhhhh'],
        [22,'kboayyyyyyyhhhhhhh'],[22,'kboayyyyyyyyyhhhhh'],
        [21,'kbooaayyyyyyyhhhhh'],[20,'kbooaayyyyyyyyyyyyy'],
        [19,'kbooooaaayyyyyyyyyya'],[18,'kbaaybooaaayyyyyyyyyy'],
        [17,'kbaytybbooaayyyyyyyaa'],[16,'kbayhtybboooaaayyyyaaa'],
        [15,'kbayhhtybkboooaaaaaaaa'],[14,'kbayhhtybkkboooaaaaa'],
        [14,'koyhhtybkk.kbboooooo'],[14,'koyhtybkk...kkbddbb'],
        [15,'kbyybkk.....'],[16,'kbkk....']
      ])
      if(drop>1){
        clear(29,54,15,5)
        stamp(29,54,drop===3?['kkkkwppwkwwk','...kwpwkswk','...kkkk.kk']:['kkkkwpppwkwwk','...kwwpwkswwk','....kkkk.kkk'])
      }
    }else{
      flank(39,[
        [17,'kaayyy'],[17,'koyyyhhhh'],[17,'kbayyyhhh'],[17,'koayyyhhh'],
        [17,'koayyhhht'],[17,'koayyyyht'],[17,'koaaayyyy'],[17,'kboaaayyy'],
        [17,'kbooaayb'],[18,'kbooab'],[18,'kboob'],[19,'kbo'],[20,'kb'],
        [21,'k'],[22,'k'],[22,'k']
      ],62)
      if(drop>1){
        clear(19,53,25,6)
        talons(21,53,20,['.kksswk','kwpwwk','kwwkwk','.kk.kk'],['kssswk','kwwpwk','.kkkk'])
        for(let j=53;j<=57;j++){
          const inset=Math.floor((j-53)/2)
          for(let x=27+inset;x<=35-inset;x++)cel[64*j+x]=standing[64*j+x]
        }
      }
    }
  }
  if(id===9){
    if(v===0){
      // Hide the upright idle plume behind the open wing. Trace the cheek
      // outline down to the collar, keeping the lower tail on the other side.
      const cheekEdge=[21,21,21,22,21,20,20,19,19,19,19,17,18,18,18,20,21,21,20,19]
      cheekEdge.forEach((x,i)=>clear(0,20+i,x,1))
      clear(10,40,4,18)
      clear(8,46,2,5)
      clear(14,53,7,3)
      stamp(14,40,[
        '.....kkr', '....ksrh', '....krhh', '...ksrhhhr',
        '...krhhhhr', '...krhhhhr', '...krhhhrh', '...ksrhrhh',
        '...ksrrrh', '....ksrrr', '....kdsrr', '.....kds',
        '.....kks', '.......kk'
      ])
      stamp(35,40,[
        '  kshrk', '  kkshrk', '   krhhk', ' rhhhhrkd',
        ' rhhhhrks', ' rhhhhrksp', ' hhhhrkspp', ' hhhrrkdsp',
        ' hhhrrkdsr', ' hhrrkddsp', ' rrsskddsp', ' sssskddsp',
        ' kkskddssp', ' kkkkddsp'
      ])
      if(drop>1){
        clear(22,54,16,4)
        talons(22,54,15,['koyytk','ktytok','.kkkk'],['ktyok','koytk','.kkk'])
      }
    }else if(v===1){
      // Continue the coral gradient of the tail underneath the lifted wing.
      stamp(21,39,[
        '        ksrhhhmmhmhhhr',
        '         ksssrhhhmmhhhr',
        '      kkkksrrhhhmmhhhr',
        '    kksrssrrhhhhhhhhhrr',
        '   kdsrssrrhhhhhhhhhrsr',
        '  kddssrrhhhhhhhhhrrrrhr',
        '  kdssrrrhhhhhhhhhhhrrr',
        '   kdssrrhhhhhhhhhhhrrr',
        '  ppksrrhhhhhhhrhhrrrr',
        ' sppkdsrrhhhhhhrrhhrr',
        'kpppdksrrrhhhhhhrrhr',
        'rppppdkssrrrrrrrrrr',
        '   ppppdksrssrrr',
        '   pppppddkkds',
        '     pppddkk'
      ])
      if(drop>1){
        clear(34,55,15,4)
        stamp(35,55,drop===3?['ktyokkotk','kkotkkokk','.kkk..kk']:['.koyytkkotkk','.ktyokkkotk','..kkk..kkk'])
      }
    }else{
      // From the rear the long tail overlaps the legs completely.
      stamp(20,34,[
        '     kshhhr', '    ksrhhhr', '   ksrhhhrr', '   ksrhhrdr',
        '  ksrhhrrds', '  ksrhrrdss', '  ksrhrdssrr', '  ksrhdssrr',
        '  ksrhdssp', '  kkssdspp', '   ksdsspp', '    kddss',
        '    pkds'
      ])
      stamp(40,34,[
        'rhhrsk.....', 'rhhhrsk....', 'rrhhhrsk...', 'rrrhhhrk....',
        'drrhhhrk....', 'sdrhhhrsk...', 'ssdrhhhrk...', 'ssdrhhrsk....',
        'pssdrhrsk....', 'ppsdshrsk....', 'ppssdssdk.....', 'appsssdk......',
        'amppssk.......', '  amppkk.....','    ppk....','    ppk....','      ....'
      ])
    }
  }
  if(id===13){
    if(v===0){
      flank(31,[
        [12,'kdfmmf'],[13,'kdffmf'],[14,'kdmmmp'],[15,'kdmmp'],
        [15,'kfmmp'],[15,'kfmmp'],[14,'kdfppm'],[14,'kdmspp'],
        [14,'kfmslp'],[14,'kfplhm'],[14,'kfplsm'],[14,'kfmspm'],
        [14,'kdfmmm'],[14,'kdfmmp'],[15,'kdfmp'],[15,'kdmmpl'],
        [15,'kdfplh'],[16,'kdfps'],[16,'kkfmm'],[17,'kkdmm'],
        [18,'kkdfm'],[20,'kkdf'],[21,'kk']
      ],62)
      if(drop>1){
        clear(19,53,26,6)
        stamp(21,53,['kkkddddkkkkkkddddkkk'])
        talons(22,54,18,['kayayk','kybybk','.kkkk'],['kayayk','kbybk','.kkk'])
      }
    }else if(v===1){
      // Restore the narrow, star-speckled flank over the lilac tail fan.
      flank(30,[
        [22,'kfm'],[22,'kfmmp'],[21,'kfmmpplp'],[21,'kfmpplsspfmfmmp'],
        [20,'kdmmpplpppmmpmmp'],[20,'kfmppmpmmmmmpmpplm'],
        [19,'kdfmmmmmmslpssmmmmp'],[19,'kdmmspmmslhlsmmmppsm'],
        [19,'kfmslpmmpwlhpmmpmps'],[19,'kfmshlspmlhmpmmspp'],
        [19,'kdmswlsmmmpmpmslhpm'],[19,'kdmslmpppplssmswhp'],
        [18,'kdfmppmmplhlsmslsp'],[17,'kdmfmmmpmswmmpmpmmp'],
        [16,'kfppdffmmslmpmmppmf'],[15,'kfplmpmmmppmmfmmplmp'],
        [14,'kfshlpmfmpmmpspmpsm'],[13,'kfpshhlfmpmpslpfspm'],
        [12,'kfpplhlpfpmphhpfmm'],[11,'kfpslhhpflhhlpfpm'],
        [10,'kfplhhlfflhpfmm'],[10,'kfshhlffllpfm'],
        [9,'kflhhffplf'],[9,'kflhffdk'],[10,'kkfkk']
      ])
      if(drop>1){
        clear(29,53,15,6)
        stamp(29,53,['ddkkdddkkk'])
        stamp(29,54,drop===3?['kayyykkbak','kbybkkkyk','.kkk..kk']:['.kyayaykkbyak','.kbyybkkkbak','..kkkk..kkk'])
      }
    }else{
      flank(29,[
        [15,'kdfmppf'],[16,'kdfmpmmpfmm'],[17,'kdfmpppssmf'],
        [17,'kfmppplssmf'],[17,'kfmpsslhpm'],[17,'kfmplshlpm'],
        [17,'kfmpslmmpf'],[16,'kfmppmmpspf'],[16,'kfmpmpmslpf'],
        [16,'kfmpspslhf'],[16,'kfmspmpslf'],[16,'kdfpspmff'],
        [16,'kdmpmlpmf'],[16,'kdmpshlp'],[16,'kdmphhlp'],
        [16,'kdmsllpf'],[16,'kdmpplpf'],[17,'kdfmmf'],
        [17,'kkdfmf'],[17,'kkdfmf'],[18,'kdfff'],[19,'kkdf'],
        [20,'kkdd'],[22,'kk'],[23,'k'],[23,'k']
      ],64)
      if(drop>1){
        clear(22,53,20,6)
        talons(24,53,15,['kdddk','kbaayk','kbybk','.kkk'],['kdddk','kbayk','.kkk'])
        for(let y=53;y<=56;y++)for(let x=29;x<=35;x++)if(standing[y*64+x])cel[y*64+x]=standing[y*64+x]
      }
    }
  }
  return cel
}
