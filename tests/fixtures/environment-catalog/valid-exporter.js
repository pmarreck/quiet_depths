const preset={name:'Probe',cloud:.12,rain:0,storm:0,waveScale:.55,waveSpeed:.75,wind:9,visibility:1};
this.Elm={ExportEnvironment:{init:()=>({ports:{environmentCatalog:{subscribe:send=>send({surfaceKnots:27,electricKnots:11,daySeconds:4321,weatherPresets:Object.fromEntries([['__proto__',preset],['constructor',preset],['clear',preset]]),timePresets:{day:{name:'Day',hour:12}}})}}})}};
