const preset={name:'Probe',cloud:.12,rain:0,storm:0,waveScale:.55,waveSpeed:.75,wind:9,visibility:1};
const subDesign={year:1972,hullColor:123,propellerColor:123,stations:[{z:-10,radius:0},{z:0,radius:2}]};
const carrierSize={halfLength:10,halfBeam:2,deckHeight:3},carrierDeck=[[0,0],[1,0],[0,1]];
const systemNames={sonar:'SONAR'},droneParts=['hull','camera'],orderFields={boat:['engine'],gun:['angle'],drone:['nosePitch']};
this.Elm={ExportPageCatalog:{init:()=>({ports:{pageCatalog:{subscribe:send=>send({surfaceKnots:27,electricKnots:11,daySeconds:4321,weatherPresets:Object.fromEntries([['__proto__',preset],['constructor',preset],['clear',preset]]),timePresets:{day:{name:'Day',hour:12}},subDesign,carrierSize,carrierDeck,systemNames,droneParts,orderFields})}}})}};
