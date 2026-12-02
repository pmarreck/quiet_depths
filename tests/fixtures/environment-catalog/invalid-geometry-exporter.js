const subDesign={stations:[{z:-10,radius:0},{z:0,radius:2}]};
const carrierSize={halfLength:10,halfBeam:2,deckHeight:3},carrierDeck=[[0,0],[1,0],[0,NaN]];
this.Elm={ExportPageCatalog:{init:()=>({ports:{pageCatalog:{subscribe:send=>send({surfaceKnots:27,electricKnots:11,daySeconds:4321,weatherPresets:{},timePresets:{},subDesign,carrierSize,carrierDeck})}}})}};
