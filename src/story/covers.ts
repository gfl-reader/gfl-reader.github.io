import { ref } from 'vue';

import type { Chapter } from '../types/assets';

import jsonIopCovers from '../data/iop-covers.json';
import jsonCoverCrops from '../data/cover-crops.json';
import jsonCoverChoices from '../data/cover-choices.json';

export interface CoverCrop {
  /** Horizontal object position, 0-100. */
  x: number;
  /** Vertical object position, 0-100. */
  y: number;
  /** Scale above 1 zooms into the cover. */
  zoom: number;
  /** Optional MOD doll overlay, positioned as bottom-centre anchor. */
  dollX?: number;
  dollY?: number;
  dollScale?: number;
  dollUrl?: string;
  dollHidden?: boolean;
}

export interface ModDoll {
  character: string;
  sprites: {
    id: string;
    url: string;
    /** Midpoint between the eyes, as a fraction of sprite width. */
    faceX?: number;
    /** Midpoint between the eyes, as a fraction of sprite height. */
    faceY?: number;
    /** How the anchor was obtained: "yunet" or "manual". */
    faceSource?: string;
  }[];
  metrics?: {
    width: number;
    height: number;
    bbox: number[];
    centroid?: [number, number] | undefined;
    rows?: number[][];
    skinRows?: number[][];
  };
  /** Precomputed default placement when density rows are not shipped. */
  placement?: { x: number; y: number; scale: number };
}

/**
 * Sprites and bottom-centre placements for every MOD chapter, derived from
 * src/data/mod-dolls.json. test/covers.test.ts verifies parity with the
 * generated file; the multi-megabyte density rows stay behind a dynamic import
 * used only by the cover audit page.
 */
// eslint-disable-next-line max-len
const MOD_DOLL_SUMMARY = JSON.parse('{"Colt Revolver":{"character":"M1873Mod","sprites":[{"id":"0","url":"/images/m1873mod/pic_M1873Mod.png","faceX":0.467,"faceY":0.25,"faceSource":"manual"}],"placement":{"x":54,"y":-57,"scale":417}},"M1911":{"character":"M1911Mod","sprites":[{"id":"0","url":"/images/m1911mod/pic_M1911Mod.png","faceX":0.439,"faceY":0.0931,"faceSource":"yunet"}],"placement":{"x":54,"y":-5,"scale":410}},"Nagant Revolver":{"character":"M1895Mod","sprites":[{"id":"0","url":"/images/m1895mod/pic_M1895Mod.png","faceX":0.5056,"faceY":0.2258,"faceSource":"yunet"}],"placement":{"x":54,"y":-10,"scale":374}},"Tokarev":{"character":"NPC_TT33Mod","sprites":[{"id":"0","url":"/images/npc_tt33mod/NPC_TT33Mod_0.png","faceX":0.5089,"faceY":0.1478,"faceSource":"yunet"}],"placement":{"x":54,"y":-5,"scale":340}},"Stechkin":{"character":"APSMod","sprites":[{"id":"0","url":"/images/apsmod/pic_APSMod.png","faceX":0.4967,"faceY":0.1448,"faceSource":"yunet"}],"placement":{"x":54,"y":-5,"scale":340}},"Makarov":{"character":"PMMod","sprites":[{"id":"2","url":"/images/pmmod/pic_PMMod_smile.png","faceX":0.5133,"faceY":0.2251,"faceSource":"yunet"},{"id":"0","url":"/images/pmmod/pic_PMMod.png","faceX":0.533,"faceY":0.227,"faceSource":"yunet"}],"placement":{"x":54,"y":-71,"scale":475}},"PPK":{"character":"PPKMod","sprites":[{"id":"0","url":"/images/ppkmod/pic_PPKMod.png","faceX":0.4216,"faceY":0.092,"faceSource":"yunet"}],"placement":{"x":54,"y":-6,"scale":339}},"C96":{"character":"C96Mod","sprites":[{"id":"0","url":"/images/c96mod/pic_C96Mod.png","faceX":0.5054,"faceY":0.212,"faceSource":"yunet"}],"placement":{"x":54,"y":-7,"scale":344}},"Type 92":{"character":"92typeMod","sprites":[{"id":"0","url":"/images/92typemod/pic_92typeMod.png","faceX":0.5068,"faceY":0.1278,"faceSource":"yunet"},{"id":"2","url":"/images/92typemod/pic_92typeMod_2.png","faceX":0.5116,"faceY":0.118,"faceSource":"yunet"}],"placement":{"x":54,"y":-5,"scale":341}},"PPSh-41":{"character":"PPsh41MOD","sprites":[{"id":"0","url":"/images/ppsh41mod/PPsh41MOD_1.png","faceX":0.4874,"faceY":0.1429,"faceSource":"yunet"}],"placement":{"x":54,"y":-9,"scale":343}},"MP5":{"character":"MP5Mod","sprites":[{"id":"0","url":"/images/mp5mod/pic_MP5Mod.png","faceX":0.4962,"faceY":0.1471,"faceSource":"yunet"}],"placement":{"x":54,"y":-8,"scale":389}},"Sten MkII":{"character":"StenMK2Mod","sprites":[{"id":"0","url":"/images/stenmk2mod/pic_StenMK2Mod.png","faceX":0.492,"faceY":0.1996,"faceSource":"yunet"}],"placement":{"x":54,"y":-34,"scale":369}},"Beretta Model 38":{"character":"MAB38Mod","sprites":[{"id":"0","url":"/images/mab38mod/pic_MAB38Mod.png","faceX":0.4985,"faceY":0.1153,"faceSource":"yunet"}],"placement":{"x":54,"y":-5,"scale":339}},"Micro Uzi":{"character":"MicroUZIMod","sprites":[{"id":"0","url":"/images/microuzimod/pic_MicroUZIMod.png","faceX":0.5233,"faceY":0.1285,"faceSource":"yunet"}],"placement":{"x":54,"y":-5,"scale":339}},"M14":{"character":"M14Mod","sprites":[{"id":"0","url":"/images/m14mod/pic_M14Mod.png","faceX":0.5034,"faceY":0.1669,"faceSource":"yunet"}],"placement":{"x":54,"y":-28,"scale":364}},"Mosin-Nagant":{"character":"M1891Mod","sprites":[{"id":"0","url":"/images/m1891mod/pic_M1891Mod.png","faceX":0.5001,"faceY":0.1036,"faceSource":"yunet"}],"placement":{"x":54,"y":-7,"scale":349}},"SV-98":{"character":"SV98Mod","sprites":[{"id":"0","url":"/images/sv98mod/pic_SV98Mod.png","faceX":0.5769,"faceY":0.1397,"faceSource":"yunet"}],"placement":{"x":54,"y":-14,"scale":351}},"Kar98k":{"character":"98k","sprites":[{"id":"MOD","url":"/images/98kmod/pic_98KMod.png","faceX":0.5632,"faceY":0.1624,"faceSource":"yunet"}],"placement":{"x":54,"y":-11,"scale":381}},"Type 56":{"character":"56typeRMod","sprites":[{"id":"0","url":"/images/56typermod/pic_56typeRMod.png","faceX":0.4455,"faceY":0.2044,"faceSource":"yunet"}],"placement":{"x":54,"y":-25,"scale":375}},"Lee-Enfield":{"character":"MLEMK1","sprites":[{"id":"MOD","url":"/images/mlemk1mod/pic_MLEMK1Mod.png","faceX":0.5358,"faceY":0.1412,"faceSource":"yunet"}],"placement":{"x":54,"y":-25,"scale":359}},"FN-49":{"character":"FN49Mod","sprites":[{"id":"0","url":"/images/fn49mod/pic_FN49Mod.png","faceX":0.5033,"faceY":0.0753,"faceSource":"yunet"}],"placement":{"x":54,"y":-4,"scale":344}},"NTW-20":{"character":"NTW20Mod","sprites":[{"id":"0","url":"/images/ntw20mod/pic_NTW20Mod.png","faceX":0.4611,"faceY":0.1829,"faceSource":"yunet"}],"placement":{"x":54,"y":-11,"scale":356}},"M4A1":{"character":"M4A1Mod","sprites":[{"id":"0","url":"/images/m4a1mod/pic_M4A1Mod.png","faceX":0.4954,"faceY":0.1021,"faceSource":"yunet"}],"placement":{"x":54,"y":-5,"scale":342}},"M4 SOPMOD II":{"character":"M4 SOPMOD IIMod","sprites":[{"id":"0","url":"/images/m4 sopmod iimod/pic_M4 SOPMOD IIMod.png","faceX":0.5099,"faceY":0.1107,"faceSource":"yunet"}],"placement":{"x":54,"y":-9,"scale":348}},"ST AR-15":{"character":"AR15Mod","sprites":[{"id":"0","url":"/images/ar15mod/pic_AR15Mod.png","faceX":0.504,"faceY":0.1003,"faceSource":"yunet"}],"placement":{"x":54,"y":-8,"scale":344}},"AS Val":{"character":"ASVALMod","sprites":[{"id":"0","url":"/images/asvalmod/pic_ASVALMod.png","faceX":0.5058,"faceY":0.1226,"faceSource":"yunet"}],"placement":{"x":54,"y":-12,"scale":352}},"StG44":{"character":"STG44Mod","sprites":[{"id":"0","url":"/images/stg44mod/pic_STG44Mod.png","faceX":0.5094,"faceY":0.1219,"faceSource":"yunet"}],"placement":{"x":54,"y":-7,"scale":342}},"G3":{"character":"G3Mod","sprites":[{"id":"0","url":"/images/g3mod/pic_G3Mod.png","faceX":0.5573,"faceY":0.1159,"faceSource":"yunet"}],"placement":{"x":54,"y":-9,"scale":345}},"G36":{"character":"G36Mod","sprites":[{"id":"0","url":"/images/g36mod/pic_G36Mod.png","faceX":0.4866,"faceY":0.1343,"faceSource":"yunet"}],"placement":{"x":54,"y":-7,"scale":343}},"HK416":{"character":"HK416Mod","sprites":[{"id":"0","url":"/images/hk416mod/pic_HK416Mod.png","faceX":0.5036,"faceY":0.1161,"faceSource":"yunet"}],"placement":{"x":54,"y":-7,"scale":344}},"Type 56-1":{"character":"56-1typeMod","sprites":[{"id":"0","url":"/images/56-1typemod/pic_56-1typeMod.png","faceX":0.5037,"faceY":0.2457,"faceSource":"yunet"},{"id":"1","url":"/images/56-1typemod/pic_56-1typeMod_D.png","faceX":0.5099,"faceY":0.5261,"faceSource":"yunet"}],"placement":{"x":54,"y":-81,"scale":446}},"Galil":{"character":"ARMod","sprites":[{"id":"0","url":"/images/armod/pic_ARMod.png","faceX":0.5096,"faceY":0.1579,"faceSource":"yunet"}],"placement":{"x":54,"y":-10,"scale":349}},"M1918":{"character":"M1918Mod","sprites":[{"id":"0","url":"/images/m1918mod/pic_M1918Mod.png","faceX":0.5117,"faceY":0.1536,"faceSource":"yunet"}],"placement":{"x":54,"y":-6,"scale":343}},"M1919A4":{"character":"M1919A4Mod","sprites":[{"id":"0","url":"/images/m1919a4mod/pic_M1919A4Mod.png","faceX":0.4867,"faceY":0.2856,"faceSource":"yunet"}],"placement":{"x":54,"y":-87,"scale":450}},"LWMMG":{"character":"LWMMGMod","sprites":[{"id":"0","url":"/images/lwmmgmod/pic_LWMMGMod.png","faceX":0.4841,"faceY":0.1018,"faceSource":"yunet"}],"placement":{"x":54,"y":-9,"scale":386}},"MG3":{"character":"MG3Mod","sprites":[{"id":"0","url":"/images/mg3mod/pic_MG3Mod.png","faceX":0.4936,"faceY":0.1246,"faceSource":"yunet"}],"placement":{"x":54,"y":-11,"scale":347}},"Bren":{"character":"BrenMKMod","sprites":[{"id":"0","url":"/images/brenmkmod/pic_BrenMKMod.png","faceX":0.6148,"faceY":0.2574,"faceSource":"yunet"}],"placement":{"x":54,"y":-6,"scale":341}},"MP-446":{"character":"MP446Mod","sprites":[{"id":"0","url":"/images/mp446mod/pic_MP446Mod.png","faceX":0.5038,"faceY":0.1257,"faceSource":"yunet"}],"placement":{"x":54,"y":-10,"scale":360}},"IDW":{"character":"IDWMod","sprites":[{"id":"0","url":"/images/idwmod/pic_IDWMod.png","faceX":0.5001,"faceY":0.1507,"faceSource":"yunet"}],"placement":{"x":54,"y":-5,"scale":513}},"Type 64":{"character":"64typeMod","sprites":[{"id":"0","url":"/images/64typemod/pic_64typeMod.png","faceX":0.4942,"faceY":0.1148,"faceSource":"yunet"}],"placement":{"x":54,"y":-11,"scale":371}},"Hanyang Type 88":{"character":"88typeMod","sprites":[{"id":"0","url":"/images/88typemod/pic_88typeMod.png","faceX":0.5047,"faceY":0.1504,"faceSource":"yunet"}],"placement":{"x":54,"y":-6,"scale":341}},"M950A":{"character":"M950A","sprites":[{"id":"10","url":"/images/m950a/pic_M950A_3.png","faceX":0.5394,"faceY":0.1261,"faceSource":"yunet"},{"id":"0","url":"/images/m950a/pic_M950A.png","faceX":0.5011,"faceY":0.1475,"faceSource":"yunet"},{"id":"8","url":"/images/m950a/pic_M950A_1.png","faceX":0.4984,"faceY":0.1101,"faceSource":"yunet"},{"id":"9","url":"/images/m950a/pic_M950A_2.png","faceX":0.5008,"faceY":0.1208,"faceSource":"yunet"}],"placement":{"x":54,"y":-4,"scale":337}},"UMP9":{"character":"UMP9Mod","sprites":[{"id":"0","url":"/images/ump9mod/pic_UMP9Mod.png","faceX":0.5169,"faceY":0.0996,"faceSource":"yunet"}],"placement":{"x":54,"y":-9,"scale":353}},"UMP45":{"character":"UMP45Mod","sprites":[{"id":"0","url":"/images/ump45mod/pic_UMP45Mod.png","faceX":0.4782,"faceY":0.0957,"faceSource":"yunet"}],"placement":{"x":54,"y":-7,"scale":341}},"G36C":{"character":"G36CMod","sprites":[{"id":"0","url":"/images/g36cmod/pic_G36C.png","faceX":0.4927,"faceY":0.1393,"faceSource":"yunet"}],"placement":{"x":54,"y":-9,"scale":343}},"Welrod MkII":{"character":"WelrodMod","sprites":[{"id":"0","url":"/images/welrodmod/pic_WelrodMod.png","faceX":0.5156,"faceY":0.1245,"faceSource":"yunet"}],"placement":{"x":54,"y":-10,"scale":349}},"Suomi":{"character":"KP31Mod","sprites":[{"id":"0","url":"/images/kp31mod/pic_KP31Mod.png","faceX":0.4692,"faceY":0.1664,"faceSource":"yunet"}],"placement":{"x":54,"y":-13,"scale":380}},"G11":{"character":"G11Mod","sprites":[{"id":"0","url":"/images/g11mod/pic_G11Mod.png","faceX":0.5224,"faceY":0.1371,"faceSource":"yunet"}],"placement":{"x":54,"y":-14,"scale":360}},"Super SASS":{"character":"SuperSASSMod","sprites":[{"id":"0","url":"/images/supersassmod/pic_SuperSASSMod.png","faceX":0.5083,"faceY":0.2685,"faceSource":"yunet"}],"placement":{"x":54,"y":-67,"scale":459}},"MG4":{"character":"MG4Mod","sprites":[{"id":"0","url":"/images/mg4mod/pic_MG4Mod.png","faceX":0.5028,"faceY":0.111,"faceSource":"yunet"}],"placement":{"x":54,"y":-7,"scale":345}},"Type 79":{"character":"79typeMod","sprites":[{"id":"0","url":"/images/79typemod/pic_79typeMod.png","faceX":0.4656,"faceY":0.1139,"faceSource":"yunet"}],"placement":{"x":54,"y":-5,"scale":339}},"EVO 3":{"character":"EVO3Mod","sprites":[{"id":"0","url":"/images/evo3mod/pic_EVO3Mod.png","faceX":0.5235,"faceY":0.1452,"faceSource":"yunet"}],"placement":{"x":54,"y":-7,"scale":344}},"PP-19":{"character":"pp19Mod","sprites":[{"id":"0","url":"/images/pp19mod/pic_PP19Mod.png","faceX":0.4848,"faceY":0.1328,"faceSource":"yunet"}],"placement":{"x":54,"y":-16,"scale":358}},"RO635":{"character":"RO635Mod","sprites":[{"id":"0","url":"/images/ro635mod/pic_RO635Mod.png","faceX":0.483,"faceY":0.155,"faceSource":"yunet"}],"placement":{"x":54,"y":-6,"scale":351}},"M1897":{"character":"M1897Mod","sprites":[{"id":"0","url":"/images/m1897mod/pic_M1897Mod.png","faceX":0.5174,"faceY":0.1382,"faceSource":"yunet"}],"placement":{"x":54,"y":-21,"scale":367}},"M500":{"character":"m500Mod","sprites":[{"id":"1","url":"/images/m500mod/pic_M500Mod_D.png","faceX":0.489,"faceY":0.2,"faceSource":"manual"},{"id":"3","url":"/images/m500mod/pic_M500_Dog.png","faceX":0.438,"faceY":0.2374,"faceSource":"yunet"}],"placement":{"x":54,"y":-9,"scale":444}},"RMB-93":{"character":"RMB93Mod","sprites":[{"id":"0","url":"/images/rmb93mod/pic_RMB93Mod.png","faceX":0.4948,"faceY":0.1518,"faceSource":"yunet"}],"placement":{"x":54,"y":-39,"scale":392}},"Type 97 Shotgun":{"character":"64typeMod","sprites":[{"id":"0","url":"/images/64typemod/pic_64typeMod.png","faceX":0.4942,"faceY":0.1148,"faceSource":"yunet"}],"placement":{"x":54,"y":-11,"scale":371}},"SPAS-12":{"character":"NPC-SPAS12Mod","sprites":[{"id":"0","url":"/images/npc-spas12mod/NPC-SPAS12_0.png","faceX":0.5098,"faceY":0.2296,"faceSource":"yunet"}],"placement":{"x":54,"y":-4,"scale":338}},"Ribeyrolles":{"character":"RibeyrollesMOD","sprites":[{"id":"0","url":"/images/ribeyrollesmod/ribeyrollesMOD1.png","faceX":0.537,"faceY":0.1662,"faceSource":"yunet"},{"id":"2","url":"/images/ribeyrollesmod/pic_Ribeyrolles_mod3.png","faceX":0.4991,"faceY":0.0958,"faceSource":"yunet"},{"id":"1","url":"/images/ribeyrollesmod/ribeyrollesMOD2.png","faceX":0.527,"faceY":0.1573,"faceSource":"yunet"}],"placement":{"x":54,"y":-11,"scale":346}},"F1":{"character":"F1Mod","sprites":[{"id":"0","url":"/images/f1mod/pic_F1Mod.png","faceX":0.4922,"faceY":0.1538,"faceSource":"yunet"}],"placement":{"x":54,"y":-11,"scale":347}},"Zas M21":{"character":"NPC-ZastavaM21Mod","sprites":[{"id":"0","url":"/images/npc-zastavam21mod/NPC-ZastavaM21Mod_0.png","faceX":0.4962,"faceY":0.1195,"faceSource":"yunet"}],"placement":{"x":54,"y":-6,"scale":342}},"Type 80":{"character":"80typeMod","sprites":[{"id":"0","url":"/images/80typemod/pic_80typeMod剧情用.png","faceX":0.5042,"faceY":0.149,"faceSource":"yunet"}],"placement":{"x":54,"y":-9,"scale":341}},"XM3":{"character":"xm3","sprites":[{"id":"MOD","url":"/images/xm3mod/pic_XM3Mod.png","faceX":0.4767,"faceY":0.1806,"faceSource":"yunet"}],"placement":{"x":54,"y":-35,"scale":412}},"Gepard M1":{"character":"GepardM1","sprites":[{"id":"8","url":"/images/gepardm1/pic_GepardM1_MOD.png","faceX":0.508,"faceY":0.109,"faceSource":"manual"},{"id":"0","url":"/images/gepardm1/pic_GepardM1.png","faceX":0.5045,"faceY":0.2825,"faceSource":"yunet"}],"placement":{"x":54,"y":-6,"scale":340}},"AN-94":{"character":"AN94MOD","sprites":[{"id":"0","url":"/images/an94mod/pic_AN94Mod.png","faceX":0.4959,"faceY":0.0978,"faceSource":"yunet"}],"placement":{"x":54,"y":-2,"scale":334}},"AK-12":{"character":"NPC-AK12Mod","sprites":[{"id":"11","url":"/images/npc-ak12mod/NPC-AK12Mod_11.png","faceX":0.4809,"faceY":0.0892,"faceSource":"yunet"},{"id":"0","url":"/images/npc-ak12mod/NPC-AK12Mod_0.png","faceX":0.4799,"faceY":0.0853,"faceSource":"yunet"},{"id":"4","url":"/images/npc-ak12mod/NPC-AK12Mod_4.png","faceX":0.4821,"faceY":0.0885,"faceSource":"yunet"},{"id":"10","url":"/images/npc-ak12mod/NPC-AK12Mod_10.png","faceX":0.481,"faceY":0.0911,"faceSource":"yunet"},{"id":"6","url":"/images/npc-ak12mod/NPC-AK12Mod_6.png","faceX":0.4845,"faceY":0.0881,"faceSource":"yunet"},{"id":"7","url":"/images/npc-ak12mod/NPC-AK12Mod_7.png","faceX":0.4807,"faceY":0.0888,"faceSource":"yunet"},{"id":"13","url":"/images/npc-ak12mod/NPC-AK12Mod_13.png","faceX":0.484,"faceY":0.089,"faceSource":"yunet"}],"placement":{"x":54,"y":-2,"scale":333}},"K5":{"character":"K5Mod","sprites":[{"id":"0","url":"/images/k5mod/pic_K5Mod.png","faceX":0.5186,"faceY":0.1102,"faceSource":"yunet"}],"placement":{"x":54,"y":-6,"scale":342}},"XM8":{"character":"XM8MOD","sprites":[{"id":"0","url":"/images/xm8mod/XM8MOD_1.png","faceX":0.534,"faceY":0.0924,"faceSource":"yunet"}],"placement":{"x":54,"y":-9,"scale":344}},"MP-443":{"character":"MP443_MOD","sprites":[{"id":"0","url":"/images/mp443_mod/pic_MP443Mod.png","faceX":0.536,"faceY":0.1114,"faceSource":"yunet"}],"placement":{"x":54,"y":-7,"scale":340}},"GSh-18":{"character":"gsh18","sprites":[{"id":"MOD","url":"/images/gsh18/pic_GSH18_1.png","faceX":0.5333,"faceY":0.0943,"faceSource":"yunet"}],"placement":{"x":54,"y":-3,"scale":336}},"Type 100":{"character":"Type100Mod","sprites":[{"id":"0","url":"/images/type100mod/pic_Type100Mod.png","faceX":0.5604,"faceY":0.1838,"faceSource":"yunet"},{"id":"2","url":"/images/type100mod/pic_Type100_2903_wunv.png","faceX":0.528,"faceY":0.1016,"faceSource":"yunet"},{"id":"3","url":"/images/type100mod/pic_Type100_4905_anya.png","faceX":0.5127,"faceY":0.1545,"faceSource":"yunet"}],"placement":{"x":54,"y":-31,"scale":366}},"OBR":{"character":"OBRMOD","sprites":[{"id":"0","url":"/images/obrmod/pic_OBRMod.png","faceX":0.4842,"faceY":0.1428,"faceSource":"yunet"},{"id":"2","url":"/images/obrmod/pic_OBRMod_2.png","faceX":0.4933,"faceY":0.1453,"faceSource":"yunet"}],"placement":{"x":54,"y":-5,"scale":340}},"Px4 Storm":{"character":"Px4StormMod","sprites":[{"id":"0","url":"/images/px4stormmod/pic_Px4StormMod.png","faceX":0.3586,"faceY":0.1427,"faceSource":"yunet"}],"placement":{"x":54,"y":-10,"scale":350}},"KSVK":{"character":"KSVK","sprites":[{"id":"7","url":"/images/ksvk/pic_KSVK_1.png","faceX":0.5106,"faceY":0.1441,"faceSource":"yunet"},{"id":"0","url":"/images/ksvk/pic_KSVK.png","faceX":0.5419,"faceY":0.1582,"faceSource":"yunet"},{"id":"6","url":"/images/ksvk/pic_KSVK_3405_1.png","faceX":0.5102,"faceY":0.1715,"faceSource":"yunet"},{"id":"2","url":"/images/ksvk/pic_KSVK_3405.png","faceX":0.6155,"faceY":0.2369,"faceSource":"yunet"}],"placement":{"x":54,"y":-4,"scale":338}},"Falcon":{"character":"NPC-Falcon","sprites":[{"id":"0","url":"/images/npc-falcon/NPC-FalconMOD_0.png","faceX":0.4385,"faceY":0.2091,"faceSource":"yunet"}],"placement":{"x":54,"y":-46,"scale":402}},"EM-2":{"character":"NPC-EM2","sprites":[{"id":"0","url":"/images/npc-em2/NPC_EM2MOD_0.png","faceX":0.5166,"faceY":0.1294,"faceSource":"yunet"}],"placement":{"x":54,"y":-11,"scale":350}},"MP41":{"character":"NPC-MP41Mod","sprites":[{"id":"0","url":"/images/npc-mp41mod/NPC-MP41Mod_0.png","faceX":0.4834,"faceY":0.0983,"faceSource":"yunet"}],"placement":{"x":54,"y":-5,"scale":340}},"DP-12":{"character":"DP12MOD","sprites":[{"id":"0","url":"/images/dp12mod/pic_DP12Mod.png","faceX":0.5321,"faceY":0.1968,"faceSource":"yunet"}],"placement":{"x":54,"y":-52,"scale":386}},"CR-21":{"character":"NPC-CR21Mod","sprites":[{"id":"0","url":"/images/npc-cr21mod/pic_CR21Mod.png","faceX":0.5919,"faceY":0.1104,"faceSource":"yunet"}],"placement":{"x":54,"y":-7,"scale":344}},"AK-15":{"character":"AK15MOD","sprites":[{"id":"0","url":"/images/ak15mod/AK15MOD_1.png","faceX":0.4871,"faceY":0.0799,"faceSource":"yunet"}],"placement":{"x":54,"y":-2,"scale":334}},"Rex Zero 1":{"character":"NPC_RexZero1","sprites":[{"id":"0","url":"/images/npc_rexzero1/NPC_RexZero1_0.png","faceX":0.5712,"faceY":0.2448,"faceSource":"yunet"}],"placement":{"x":54,"y":-43,"scale":417}}}') as Record<string, ModDoll>;

/**
 * First cover candidate per chapter, derived from
 * src/data/chapter-cover-candidates.json (verified in test/covers.test.ts).
 * The full candidate list is only needed by the cover audit page.
 */
// eslint-disable-next-line max-len
const FIRST_COVER_CANDIDATE = JSON.parse('{"Prologue":"/images/background/打海猫.png","EP. 1 Awakening":"/images/background/cg.1-6 无人.png","EP. 1 Night Stage":"/images/background/树林.png","EP. 2 Echo":"/images/background/cg.2-6.png","EP. 2 Night Stage":"/images/background/街道.png","EP. 3 Silence":"/images/background/作战室avg.png","EP. 3 Night Stage":"/images/background/作战室avg.png","EP. 4 Message":"/images/background/cg.4-2.png","EP. 4 Night Stage":"/images/background/cg4n.png","EP. 0 Seed":"/images/background/作战室avg.png","EP. 5 Kindling":"/images/background/cg.5.png","EP. 5 Night Stage":"/images/background/cg4n.png","EP. 5.5 Operation Cube":"/images/background/cg.5-6.png","EP. 6 Comet":"/images/background/6cg-ar15b.png","EP. 6 Night Stage":"/images/background/作战室avg.png","EP. 7 Partner":"/images/background/6cg-m4.png","EP. 7 Night Stage":"/images/background/树林.png","EP. 7.5 Arctic Warfare":"/images/background/cg-cannon.png","EP. 7.75 Blindfold Theorem":"/images/background/cg4n.png","EP. 8 Spark":"/images/background/cg8-1.png","EP. 8 Night Stage":"/images/background/树林.png","EP. 8.5 Deep Dive":"/images/background/cg8-3.1.png","EP. 9 Lost":"/images/background/cg9-1.3.png","EP. 9 Night Stage":"/images/background/bg-wildbattle.png","EP. 10 Purgatory":"/images/background/cg-2017winter1.png","EP. 10 Night Stage":"/images/background/机场.png","EP. 10.5 Singularity":"/images/background/cg10-5-2.png","EP. 10.75 Continuum Turbulence":"/images/background/cg7-6.png","EP. 11 The Hunt":"/images/background/cg11-1.png","EP. 11.5 Isomer":"/images/background/cg4n.png","EP. 11.75 Shattered Connexion":"/images/background/2019summer_7.png","EP. 12 Gasp":"/images/background/6cg-ar15a.png","EP. 12.5 Polarized Light":"/images/background/cg4n.png","EP. 13 The Oblivione":"/images/background/13cg1.png","EP. 13.25 Dual Randomness":"/images/background/cg4n.png","EP. 13.5 Mirror Stage":"/images/background/2021white_newstitle.png","EP. 13.75 Poincaré Recurrence":"/images/background/19winter_lab.png","EP. 13.8 Fixed Point":"/images/background/cg.5.png","EP. 13.9 Longitudinal Strain":"/images/background/2022summer_diningcar.png","EP. 14 Slow Shock":"/images/background/cg4n.png","EP. 13.95 Eclipses & Saros":"/images/background/2022saros_messykitchen.png","EP. 15.1 The Summer Garden of Forking Paths":"/images/background/202404_report.png","EP. 15.2 Cartesian Theater":"/images/background/6cg-ar15a.png","EP. 15.3 Zero Charge":"/images/background/202407_shaw.png","EP. 15.4 Angular Gyrus":"/images/background/2021white_safehouse.png","EP. 15.5 Isolation Forest":"/images/background/202407_institute.png","EP. 15.6 Convolutional Kernel":"/images/background/cg4n.png","EP. 15.7 Roche Limit":"/images/background/bg-wildbattle.png","EP. 15.8 Virtual Pair":"/images/background/2021white_safehouse.png","EP. 15.9 Quantum Fluctuation":"/images/background/cg.2-6.png","Freaky Pandemic":"/images/background/bg_base.png","A Snowy Night Capriccio":"/images/background/雪地.png","The Photo Studio Mystery":"/images/background/2020white-2.png","Far Side of the Sea":"/images/background/bg-beach.png","Butterfly in a Cocoon":"/images/background/bg-dorm.png","One Coin Short":"/images/background/bg-barxmas.png","The Waves Wrangler":"/images/background/yongchi2021.png","Love Bakery":"/images/background/作战室avg.png","Lycan Sanctuary":"/images/background/2022_stall.png","Lost in Thoughts":"/images/background/2023newyear_office.png","Permitted! Reloading...":"/images/background/rednet.png","Maze Guess":"/images/background/2023newyear_office.png","Silent Sandtable":"/images/background/202408_warehouse.png","Returning Commander":"/images/background/雪地.png","Theater":"/images/background/作战室avg.png","Protocol Assimilation":"/images/background/作战室avg.png","Operation Rabbit Hunt":"/images/background/作战室avg.png","Only Master":"/images/background/cg4n.png","Glory Day":"/images/background/cg-djmax1.png","Valhalla":"/images/background/va11_cg3.png","Dream Theater":"/images/background/guncgstreet.png","Bounty Feast":"/images/background/2020tctddarkarea1.png","My Devil\'s Frontline":"/images/background/21jashin_sinbaotyo.png","The Glistening Bloom":"/images/background/2023saga_street_a.png","Through the Looking-Glass":"/images/background/作战室avg.png","Lorenz Butterfly":"/images/background/树林.png","Becoming a Star":"/images/background/单挑.png","Weekend Poker Night":"/images/background/bg-bar.png","Operation Starchaser":"/images/background/树林.png","Her Smile":"/images/background/bg-bar.png","Colt Revolver":"/images/background/bg_base.png","M1911":"/images/background/bg-corridor.png","Nagant Revolver":"/images/background/bg-dorm.png","Tokarev":"/images/background/bg-wildbattle.png","Stechkin":"/images/background/bg-bar.png","Makarov":"/images/background/bg-dorm.png","PPK":"/images/background/2022winter_redareab.png","C96":"/images/background/bg_inner.png","Type 92":"/images/background/bg-dorm.png","PPSh-41":"/images/background/cg4n.png","MP5":"/images/background/bg-grasswedding.png","Sten MkII":"/images/background/bg-burncity.png","Beretta Model 38":"/images/background/bg_base.png","Micro Uzi":"/images/background/metro.png","M14":"/images/background/bg_base.png","Mosin-Nagant":"/images/background/bg9-dinner.png","SV-98":"/images/background/bg_inner.png","Kar98k":"/images/background/单挑.png","Type 56":"/images/background/bg-dorm.png","Lee-Enfield":"/images/background/2020summerflowerfield.png","FN-49":"/images/background/作战室avg.png","NTW-20":"/images/background/bg_base.png","M4A1":"/images/background/bg-theatre.png","M4 SOPMOD II":"/images/background/2020summerflowerfield.png","ST AR-15":"/images/background/bg-theatre.png","AS Val":"/images/background/雪地.png","StG44":"/images/background/单挑.png","G3":"/images/background/bg_base.png","G36":"/images/background/bg-wedding.png","HK416":"/images/background/作战室avg.png","Type 56-1":"/images/background/bg-corridor.png","Galil":"/images/background/bg-bar.png","M1918":"/images/background/bg-bar.png","M1919A4":"/images/background/bg7-3.png","LWMMG":"/images/background/cg4n.png","MG3":"/images/background/树林.png","Bren":"/images/background/bg-warehouseoff.png","MP-446":"/images/background/bg-warehouseoff.png","IDW":"/images/background/bg-dinnernoman.png","Type 64":"/images/background/bg7-3.png","Hanyang Type 88":"/images/background/cg4n.png","M950A":"/images/background/bg-bar.png","UMP9":"/images/background/bg-dinnernoman.png","UMP45":"/images/background/bg-dinnernoman.png","G36C":"/images/background/bg-dorm.png","Welrod MkII":"/images/background/bg-warehouseon.png","Suomi":"/images/background/bg-barxmas.png","G11":"/images/background/bg7-3.png","Super SASS":"/images/background/bg-dorm.png","MG4":"/images/background/bg-dorm.png","Type 79":"/images/background/bg-dinnernoman.png","EVO 3":"/images/background/bg9-dinner.png","PP-19":"/images/background/作战室avg.png","RO635":"/images/background/bg-grasswedding.png","M1897":"/images/background/19winter_inbg_1.png","M500":"/images/background/bg-wildbattle.png","RMB-93":"/images/background/bg-dorm.png","Type 97 Shotgun":"/images/background/bg-dorm.png","SPAS-12":"/images/background/bg-beach.png","Ribeyrolles":"/images/background/17xh-networld.png","F1":"/images/background/bg-dorm.png","Zas M21":"/images/background/作战室avg.png","Type 80":"/images/background/bg-corridor.png","XM3":"/images/background/bg-bar.png","Gepard M1":"/images/background/bg-bar.png","AN-94":"/images/background/bg-dinnernoman.png","AK-12":"/images/background/bg-beach.png","K5":"/images/background/bg-dorm.png","XM8":"/images/background/bg-bar.png","MP-443":"/images/background/bg-sanatorium.png","GSh-18":"/images/background/bg-corridor.png","Type 100":"/images/background/冰湖.png","OBR":"/images/background/作战室avg.png","Px4 Storm":"/images/background/bg_city.png","KSVK":"/images/background/bg-dorm.png","Falcon":"/images/background/bg-dorm.png","EM-2":"/images/background/bg-dinnernoman.png","MP41":"/images/background/17xh-networld.png","DP-12":"/images/background/bg-dinnernoman.png","CR-21":"/images/background/树林.png","AK-15":"/images/background/17xh-shootingrange.png","Rex Zero 1":"/images/background/2021summer_street.png","Dolls":"/images/background/作战室avg.png","Coalition":"/images/background/作战室avg.png","Humans":"/images/background/2021summer_securitybureau.png","P38":"/images/background/bg-beach.png","Thompson":"/images/background/bg-corridor.png","Vector":"/images/background/bg-wedding.png","Skorpion":"/images/background/作战室avg.png","MP7":"/images/background/bg-beach.png","m45":"/images/background/bg7-3.png","Springfield":"/images/background/bg9-dinner.png","M21":"/images/background/bg-barxmas.png","SVD":"/images/background/bg-barxmas.png","WA2000":"/images/background/bg9-dinner.png","M16A1":"/images/background/bg-burncity.png","AK-74U":"/images/background/bg-dorm.png","G41":"/images/background/bg-beach.png","FAMAS":"/images/background/17xh-networld.png","FNC":"/images/background/作战室avg.png","MG34":"/images/background/bg_street.png","Grizzly MkV":"/images/background/bg-dorm.png","SPP-1":"/images/background/bg-warehouseon.png","Mk23":"/images/background/bg7-3.png","FAL":"/images/background/bg-beach.png","MG5":"/images/background/树林.png","Serdyukov":"/images/background/bg-beach.png","Z-62":"/images/background/bg-dorm.png","PSG-1":"/images/background/bg-dorm.png","OTs-14":"/images/background/bg-dorm.png","M99":"/images/background/bg-dinnernoman.png","SR-3MP":"/images/background/bg-bar.png","Five-seveN":"/images/background/bg-bar.png","G28":"/images/background/bg-dinnernoman.png","IWS 2000":"/images/background/bg-dorm.png","AEK-999":"/images/background/bg_city.png","M590":"/images/background/bg-barspring.png","Saiga-12":"/images/background/bg_base.png","AA-12":"/images/background/bg-beach.png","FP-6":"/images/background/bg-temporarybase.png","M1014":"/images/background/bg-wedding.png","CZ75":"/images/background/bg-dorm.png","PKP":"/images/background/作战室avg.png","Type 81 Carbine":"/images/background/bg_base.png","ART556":"/images/background/bg_base.png","TMP":"/images/background/bg-dorm.png","DSR-50":"/images/background/bg-corridor.png","PzB 39":"/images/background/bg_base.png","T91":"/images/background/bg-warehouseon.png","Contender":"/images/background/bg-bar.png","T-5000":"/images/background/单挑.png","Ameli":"/images/background/bg-beach.png","S.A.T.8":"/images/background/主界面背景.png","JS05":"/images/background/bg-dorm.png","K2":"/images/background/bg-dinnernoman.png","Thunder":"/images/background/17xh-networld.png","Honey Badger":"/images/background/bg-barxmas.png","HK21":"/images/background/bg-barxmas.png","CZ52":"/images/background/bg-dorm.png","C-MS":"/images/background/bg-beach.png","MDR":"/images/background/bg-dorm.png","TAC-50":"/images/background/playbackbg2.png","Model L":"/images/background/bg-corridor.png","M870":"/images/background/树林.png","JS 9":"/images/background/bg-dinnernoman.png","Type 88":"/images/background/bg-beach.png","P90":"/images/background/bg_base.png","Lewis":"/images/background/冰湖.png","M200":"/images/background/bg-dorm.png","PA-15":"/images/background/bg-warehouseoff.png","QBU-88":"/images/background/bg-dorm.png","MG36":"/images/background/bg-dinnernoman.png","R93":"/images/background/bg-beach.png","Type 4":"/images/background/作战室avg.png","CAWS":"/images/background/bg-dorm.png","Zas M76":"/images/background/bg-bar.png"}') as Record<string, string>;

const modDolls = MOD_DOLL_SUMMARY;

/**
 * Per-background default crops. Only listed backgrounds get a custom Y;
 * every other uncropped cover centres at 50%.
 */
const BACKGROUND_CROP_DEFAULTS: Record<string, Partial<CoverCrop>> = {
  '/images/background/bg_base.png': { y: 57 },
};

export function backgroundDefaultCrop(url?: string): Partial<CoverCrop> {
  return (url ? BACKGROUND_CROP_DEFAULTS[url] : undefined) ?? {};
}

const iopCovers = jsonIopCovers as Record<string, string>;
export const savedCoverCrops = jsonCoverCrops as Record<string, CoverCrop>;
export const savedCoverChoices = jsonCoverChoices as Record<string, string>;

interface CoverDraft {
  choices?: Record<string, string>;
  crops?: Record<string, CoverCrop>;
}

/**
 * Choices made on the cover audit page are kept in localStorage so they show
 * up in the reader before they are exported and committed.
 */
function readAuditDraft(): CoverDraft {
  try {
    return JSON.parse(localStorage.getItem('cover-audit-draft') ?? '{}') as CoverDraft;
  } catch {
    return {};
  }
}
const auditDraft = readAuditDraft();

const coverModules = import.meta.glob('../assets/chapter-images.json', { eager: true });
function readGeneratedCovers(): Record<string, string> {
  const first = Object.values(coverModules)[0] as
    | Record<string, string>
    | undefined;
  if (!first) {
    return {};
  }
  const wrapped = (first as { default?: unknown }).default;
  if (wrapped && typeof wrapped === 'object') {
    return wrapped as Record<string, string>;
  }
  return first;
}
const generatedCovers = readGeneratedCovers();

/**
 * The best cover for a chapter: an official promotional image when available,
 * otherwise the first background used by the chapter's stories.
 */
export function coverForChapter(chapter: Chapter): string | undefined {
  const chosen = auditDraft.choices?.[chapter.name]
    ?? savedCoverChoices[chapter.name]
    ?? iopCovers[chapter.name];
  if (chosen) {
    return chosen;
  }
  return FIRST_COVER_CANDIDATE[chapter.name] ?? generatedCovers[chapter.name];
}

/** The official promotional / login art from IOP Wiki, if one was mirrored. */
export function promotionalCoverForChapter(chapter: Chapter): string | undefined {
  return iopCovers[chapter.name];
}

export function coverForChapters(chapters: Chapter[]): string | undefined {
  return chapters.map(coverForChapter).find(Boolean);
}

export function cropForChapter(chapter: Chapter): CoverCrop | undefined {
  return auditDraft.crops?.[chapter.name] ?? savedCoverCrops[chapter.name];
}

export function hasPromotionalCover(chapter: Chapter): boolean {
  return iopCovers[chapter.name] !== undefined;
}

/** Reactive version counters incremented when lazy cover datasets arrive. */
export const modDollsVersion = ref(0);
export const faceAnchorsVersion = ref(0);
export const collectionMediaVersion = ref(0);

let fullModDolls: Record<string, ModDoll> | undefined;
let fullModDollsPromise: Promise<void> | undefined;
/** Load the full MOD doll density maps for the cover audit page. */
export function loadFullModDolls(): Promise<void> {
  if (!fullModDollsPromise) {
    fullModDollsPromise = import('../data/mod-dolls.json').then((module) => {
      fullModDolls = (module.default ?? module) as unknown as Record<string, ModDoll>;
      modDollsVersion.value += 1;
    });
  }
  return fullModDollsPromise;
}

export function modDollForChapter(chapter: Chapter): ModDoll | undefined {
  const loaded = modDollsVersion.value;
  return (loaded > 0 ? fullModDolls?.[chapter.name] : undefined)
    ?? modDolls[chapter.name];
}

/**
 * Default placement of the MOD doll on a cover. `x` is the percentage of the
 * cover width where the visible face (eye midpoint) should sit; the sprite is
 * shifted horizontally by its own face anchor so every face lines up.
 * Vertical placement and zoom keep the top-anchored defaults, relative to the
 * existing metrics.
 */
export function defaultDollPlacement(doll: ModDoll): { x: number; y: number; scale: number } {
  if (doll.placement) {
    return doll.placement;
  }
  const { metrics } = doll;
  if (!metrics || metrics.height <= 0) {
    return { x: 54, y: 0, scale: 400 };
  }
  const [, top, , bottom] = metrics.bbox;
  const visible = Math.max(0.01, (bottom - top) / metrics.height);
  const rawScale = 100 / (0.3 * visible);
  const scale = Math.min(900, Math.max(100, Math.round(rawScale)));
  const y = Math.round(-((top / metrics.height) * scale) - 2);
  return { x: 54, y, scale };
}

/**
 * Horizontal density centre (fraction of the image width) of the top 42% of
 * opaque pixels that are actually visible inside the cover for the given top
 * offset and sprite height (both in percent of the cover height). Focusing on
 * the topmost visible pixels tracks the head/face even when large weapons or
 * bodies shift the overall pixel mass sideways.
 */
export function visibleDensityCenterX(
  doll: ModDoll,
  topPercent: number,
  heightPercent: number,
): number {
  const rows = doll.metrics?.rows;
  const width = doll.metrics?.width ?? 0;
  if (!rows || width <= 0 || heightPercent <= 0) {
    return 0.5;
  }
  const top = topPercent / 100;
  const scale = heightPercent / 100;
  const visibleStart = Math.max(0, -top / scale);
  const visibleEnd = Math.min(1, (1 - top) / scale);
  if (visibleEnd <= visibleStart) {
    return 0.5;
  }
  const bands = rows.length;
  const centroidOf = (source: number[][], fraction: number) => {
    const overlaps = source.map((row, index) => {
      const start = index / bands;
      const end = (index + 1) / bands;
      const overlap = Math.max(0, Math.min(end, visibleEnd) - Math.max(start, visibleStart));
      return overlap * row[0];
    });
    const total = overlaps.reduce((sum, value) => sum + value, 0);
    if (total <= 0) {
      return undefined;
    }
    const target = total * fraction;
    let accumulated = 0;
    let weight = 0;
    let weightedX = 0;
    for (let index = 0; index < source.length && accumulated < target; index += 1) {
      const row = source[index];
      const take = Math.min(overlaps[index], target - accumulated);
      if (take > 0 && row[0] > 0) {
        accumulated += take;
        weight += take;
        weightedX += (row[1] / row[0]) * take;
      }
    }
    return weight > 0 ? weightedX / weight / width : undefined;
  };
  // Skin-tone pixels in the visible frame locate the face even when weapons,
  // capes or long hair shift the overall pixel density. Fall back to the
  // topmost visible pixels when no skin is in view.
  const skinRows = doll.metrics?.skinRows;
  if (skinRows) {
    const skin = centroidOf(skinRows, 0.7);
    if (skin !== undefined) {
      return skin;
    }
  }
  return centroidOf(rows, 0.42) ?? 0.5;
}

/**
 * Horizontal anchor (fraction of the sprite width) of the visible face for the
 * sprite actually rendered on a card. MOD sprites carry a detected face point
 * (midpoint between the eyes) in mod-dolls.json; when a sprite has none, fall
 * back to the visible skin/density heuristic inside the crop window.
 */
export function dollFaceAnchorX(
  doll: ModDoll | undefined,
  spriteUrl: string | undefined,
  topPercent: number,
  heightPercent: number,
): number {
  if (!doll) {
    return 0.5;
  }
  const sprite = doll.sprites.find((candidate) => candidate.url === spriteUrl);
  if (sprite && typeof sprite.faceX === 'number' && Number.isFinite(sprite.faceX)) {
    return sprite.faceX;
  }
  return visibleDensityCenterX(doll, topPercent, heightPercent);
}

export interface SkinFaceAnchor {
  /** Midpoint between the eyes, as a fraction of the sprite width. */
  x: number;
  /** Midpoint between the eyes, as a fraction of the sprite height. */
  y: number;
  /** Width of the detected face box, as a fraction of the sprite width. */
  faceW: number;
  source: string;
  /** Visible opaque bounds [x0, y0, x1, y1] as fractions of the square canvas. */
  figure: [number, number, number, number];
}

let skinFaceAnchors: Record<string, SkinFaceAnchor> | undefined;
let faceAnchorsPromise: Promise<void> | undefined;
/** Load Skin Stories and collection bust anchors for the tabs that show them. */
export function loadFaceAnchors(): Promise<void> {
  if (!faceAnchorsPromise) {
    faceAnchorsPromise = Promise.all([
      import('../data/skin-face-anchors.json'),
      import('../data/collection-face-anchors.json'),
    ]).then(([skin, collection]) => {
      skinFaceAnchors = {
        ...((skin.default ?? skin) as unknown as Record<string, SkinFaceAnchor>),
        ...((collection.default ?? collection) as unknown as Record<string, SkinFaceAnchor>),
      };
      faceAnchorsVersion.value += 1;
    });
  }
  return faceAnchorsPromise;
}

export interface CoverCandidate {
  url: string;
  count: number;
  cg: boolean;
  promo?: boolean;
}

let coverCandidatesPromise: Promise<Record<string, CoverCandidate[]>> | undefined;
/** Load the full cover candidate list for the cover audit page. */
export function loadCoverCandidates(): Promise<Record<string, CoverCandidate[]>> {
  if (!coverCandidatesPromise) {
    coverCandidatesPromise = import('../data/chapter-cover-candidates.json')
      .then((module) => (
        (module.default ?? module) as unknown as Record<string, CoverCandidate[]>
      ));
  }
  return coverCandidatesPromise;
}

interface CollectionStoryMedia {
  portrait?: string;
  cover?: string;
}

let collectionStoryMedia: Record<string, CollectionStoryMedia> | undefined;
let collectionMediaPromise: Promise<void> | undefined;
/** Load anniversary / letters portraits and default covers for collection tabs. */
export function loadCollectionMedia(): Promise<void> {
  if (!collectionMediaPromise) {
    collectionMediaPromise = import('../data/collection-portraits.json').then((module) => {
      collectionStoryMedia = (
        (module.default ?? module) as unknown as { stories: Record<string, CollectionStoryMedia> }
      ).stories;
      collectionMediaVersion.value += 1;
    }).catch((error) => {
      collectionMediaPromise = undefined;
      throw error;
    });
  }
  return collectionMediaPromise;
}

/** Transparent in-chapter portrait for an anniversary/letters story card. */
export function collectionPortraitForStory(storyKey: string): string | undefined {
  const ready = collectionMediaVersion.value;
  return ready > 0 ? collectionStoryMedia?.[storyKey]?.portrait : undefined;
}

/** Default cover for an anniversary/letters story card (its chapter background). */
export function collectionCoverForStory(storyKey: string): string | undefined {
  const ready = collectionMediaVersion.value;
  return ready > 0 ? collectionStoryMedia?.[storyKey]?.cover : undefined;
}

/** Face line for SKIN bust cards, as a percentage of card width (same as MOD). */
export const SKIN_FACE_LINE = 68;
/** Every skin face centre sits at this percentage of the card height. */
const SKIN_FACE_HEIGHT = 40;
/** On a 964px-wide card this makes the detected face box about 38px wide. */
const SKIN_FACE_WIDTH_CQW = 3.94;
/** Anniversary/letters use the same bust alignment with a larger, fuller bust. */
export const COLLECTION_FACE_WIDTH_CQW = 6.5;
/** Keep about 5px between the opaque art and the card's right edge. */
const SKIN_RIGHT_MARGIN_CQW = 0.52;

const roundCqw = (value: number) => Math.round(value * 100) / 100;

/**
 * Placement for a transparent doll bust (Skin Stories and the anniversary /
 * letters doll cards). Full-body illustrations are scaled per artwork: the
 * square sprite is sized from its detected face width so every face is about
 * the same size, while `left` + `translateX` put the eye midpoint on the face
 * line (68% of card width) and `top` puts it at 40% of the card height. The
 * bottom of the figure is cropped by the card as a bust; the opaque figure is
 * never pushed past the right edge. Lengths use cqw (1% of the card width), so
 * the artwork keeps its proportions and stays aligned in any card width.
 */
export function skinArtStyle(
  url?: string,
  faceWidthCqw = SKIN_FACE_WIDTH_CQW,
  keepFigureInCard = true,
): Record<string, string> | undefined {
  const ready = faceAnchorsVersion.value;
  const anchor = ready > 0 && url ? skinFaceAnchors?.[url] : undefined;
  if (!anchor || anchor.faceW <= 0) {
    return undefined;
  }
  const [, , x1] = anchor.figure;
  // Square sprite side in cqw: face width on screen = faceW * size.
  const idealSize = faceWidthCqw / anchor.faceW;
  // Do not let any opaque pixel reach the right edge of the card.
  const horizontalRoom = 100 - SKIN_FACE_LINE - SKIN_RIGHT_MARGIN_CQW;
  const maxSize = horizontalRoom / Math.max(0.0001, x1 - anchor.x);
  // Anniversary/letters use the same face size for every doll even when a
  // wide weapon or trailing costume would extend past the card's right edge.
  const size = keepFigureInCard ? Math.min(idealSize, maxSize) : idealSize;
  // Move the sprite up so its eye midpoint lands at SKIN_FACE_HEIGHT.
  const faceOffsetCqw = anchor.y * size;
  return {
    left: `${SKIN_FACE_LINE}%`,
    right: 'auto',
    top: `calc(${SKIN_FACE_HEIGHT}% - ${roundCqw(faceOffsetCqw)}cqw)`,
    height: `${roundCqw(size)}cqw`,
    width: 'auto',
    transform: `translateX(-${Math.round(anchor.x * 1000) / 10}%)`,
  };
}
