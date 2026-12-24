/* eslint-disable @typescript-eslint/no-loss-of-precision -- exact float32 clip coefficients */
/**
 * Native shake / zoom / fire flashes and complete SFX+BGM cues for the
 * installed prologue (`startavg/start0.txt`, identical to `0-4-1.txt`).
 *
 * Recovered from the installed Steam build (read-only research):
 * - `resources.assets`: NewAVG GameObject 13910 has one Animator (PID 86660)
 *   using AnimatorController 3094 `AVGEffectController`. Both
 *   `AVGController.animatorAVGEffect` (+0x58) and
 *   `AVGBackgroundController.animatorAVGEffect` (+0x20) point at that Animator.
 * - `GameAssembly.dll` RVAs: DecodeLine 0x1A3D3C0, WriteEffectToLineData
 *   0x1A4C2D0, PlayOneLine 0x1A4A9F0, PlayEffect2 0x1A353C0, InvokeEffect
 *   0x1A33F40, InvokeEffect1 0x1A46C80, AnimationEventBackgoundEffectFinish
 *   0x1A39E00, AnimatorEventDialogueBoxDisappear 0x1A3A420.
 * - AnimationClip curve storage is baked: each key is
 *   [time, a, b, c, d]; for the last key with time <= t:
 *   value = ((a*dt + b)*dt + c)*dt + d, dt = t - key.time.
 * - Transform generic bindings use Unity attribute ids: 1 localPosition
 *   (3 curves), 2 localRotation quaternion (4 curves), 3 localScale (3 curves).
 *   Property CRCs/ids were cross-checked against AssetStudio's
 *   AnimationClip.ConvertValueArrayToGenericBinding.
 *
 * Pure data + math only: no DOM, no timers, no asset decoding at runtime.
 * `<睁眼>` (BlackEyes PID 2815) is recorded here as a sequence cue but its
 * curve payload is owned by the eye-open effect data.
 */

export type NativeCurveKey = readonly [time: number, a: number, b: number, c: number, d: number];

export interface NativeFloatChannel {
  readonly target: 'backGroundController' | 'BlackMask' | 'BlackPointController' | 'suduxian';
  readonly type: 'Transform' | 'RectTransform' | 'Image' | 'GameObject';
  readonly property: string;
  readonly keys: readonly NativeCurveKey[];
}

export interface NativeClipEvent {
  readonly time: number;
  readonly functionName: 'AnimationEventBackgoundEffectFinish';
  readonly data: string;
}

export interface NativeAnimationClip {
  readonly clipPid: number;
  readonly name: string;
  readonly duration: number;
  readonly sampleRate: number;
  readonly loop: false;
  readonly wrapMode: number;
  readonly events: readonly NativeClipEvent[];
  readonly channels: readonly NativeFloatChannel[];
}

export type NativeClipName =
  | 'BlackMask1' | 'BlackMask2' | 'BlackPoint1' | 'BlackPoint2'
  | 'Shake' | 'RunFast' | 'Fire' | 'BlackScale';

export const NATIVE_ANIMATOR = Object.freeze({
  gameObject: 'NewAVG',
  gameObjectPid: 13910,
  animatorPid: 86660,
  controllerPid: 3094,
  controllerName: 'AVGEffectController',
  updateMode: 0,
  writeDefaultValues: true,
  layer: 0,
  statePids: Object.freeze({
    BlackMask1: 2816,
    BlackMask2: 2817,
    BlackPoint1: 2818,
    BlackPoint2: 2819,
    Shake: 2829,
    BlackEyes: 2815,
    RunFast: 2834,
    Fire: 2826,
    BlackScale: 2820,
  }),
});

export const NATIVE_CLIPS: Readonly<Record<NativeClipName, NativeAnimationClip>> = {
  BlackMask1: {
    clipPid: 2816,
    name: 'BlackMask1',
    duration: 1.0,
    sampleRate: 30.0,
    loop: false,
    wrapMode: 0,
    events: [
      {
        time: 1.0,
        functionName: 'AnimationEventBackgoundEffectFinish',
        data: 'BlackMask1',
      },
    ],
    channels: [
      {
        target: 'BlackMask',
        type: 'Image',
        property: 'm_Color.a',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.0,
            0.0,
            0.0,
            1.0,
            0.0,
          ],
          [
            1.0,
            0.0,
            0.0,
            0.0,
            1.0,
          ],
        ],
      },
    ],
  },
  BlackMask2: {
    clipPid: 2817,
    name: 'BlackMask2',
    duration: 1.0,
    sampleRate: 30.0,
    loop: false,
    wrapMode: 0,
    events: [
      {
        time: 1.0,
        functionName: 'AnimationEventBackgoundEffectFinish',
        data: 'BlackMask2',
      },
    ],
    channels: [
      {
        target: 'BlackMask',
        type: 'Image',
        property: 'm_Color.a',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            1.0,
          ],
          [
            0.0,
            0.0,
            0.0,
            -0.32941174507141113,
            1.0,
          ],
          [
            0.5,
            -3.4121952056884766,
            0.36492109298706055,
            -1.0,
            0.8352941274642944,
          ],
          [
            1.0,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
        ],
      },
    ],
  },
  BlackPoint1: {
    clipPid: 2818,
    name: 'BlackPoint1',
    duration: 0.866667,
    sampleRate: 30.0,
    loop: false,
    wrapMode: 0,
    events: [
      {
        time: 0.833333,
        functionName: 'AnimationEventBackgoundEffectFinish',
        data: 'BlackPoint1',
      },
    ],
    channels: [
      {
        target: 'BlackPointController',
        type: 'RectTransform',
        property: 'anchoredPosition.x',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            1911.0,
          ],
          [
            0.0,
            5274.09326171875,
            -2812.8505859375,
            -5574.37451171875,
            1911.0,
          ],
          [
            0.533333,
            -13501.689453125,
            9001.1240234375,
            -4074.1875,
            -1062.0,
          ],
          [
            0.866667,
            0.0,
            0.0,
            0.0,
            -1920.0,
          ],
        ],
      },
    ],
  },
  BlackPoint2: {
    clipPid: 2819,
    name: 'BlackPoint2',
    duration: 0.866667,
    sampleRate: 30.0,
    loop: false,
    wrapMode: 0,
    events: [
      {
        time: 0.866667,
        functionName: 'AnimationEventBackgoundEffectFinish',
        data: 'BlackPoint2',
      },
    ],
    channels: [
      {
        target: 'BlackPointController',
        type: 'RectTransform',
        property: 'anchoredPosition.x',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            -1920.0,
          ],
          [
            0.0,
            -13501.685546875,
            4500.56298828125,
            -2574.0,
            -1920.0,
          ],
          [
            0.333333,
            5274.09814453125,
            -5625.7041015625,
            -4074.187744140625,
            -2778.0,
          ],
          [
            0.866667,
            0.0,
            0.0,
            0.0,
            -5751.0,
          ],
        ],
      },
    ],
  },
  Shake: {
    clipPid: 2829,
    name: 'Shake',
    duration: 0.3,
    sampleRate: 30.0,
    loop: false,
    wrapMode: 0,
    events: [
      {
        time: 0.3,
        functionName: 'AnimationEventBackgoundEffectFinish',
        data: 'Shake',
      },
    ],
    channels: [
      {
        target: 'backGroundController',
        type: 'Transform',
        property: 'localRotation.x',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.0,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.033333,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.066667,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.1,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.133333,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.166667,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.2,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
        ],
      },
      {
        target: 'backGroundController',
        type: 'Transform',
        property: 'localRotation.y',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.0,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.033333,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.066667,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.1,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.133333,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.166667,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.2,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
        ],
      },
      {
        target: 'backGroundController',
        type: 'Transform',
        property: 'localRotation.z',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.0,
            -66.26974487304688,
            2.208991527557373,
            0.26997700333595276,
            0.0,
          ],
          [
            0.033333,
            -165.65969848632812,
            3.3129987716674805,
            0.19634394347667694,
            0.008999234065413475,
          ],
          [
            0.066667,
            290.8307189941406,
            -17.42534065246582,
            -0.13498853147029877,
            0.013089597225189209,
          ],
          [
            0.1,
            294.52337646484375,
            -7.854066848754883,
            -0.327241986989975,
            -2.438197643783724e-09,
          ],
          [
            0.133333,
            -706.8495483398438,
            35.342472076416016,
            0.1308981031179428,
            -0.00872653629630804,
          ],
          [
            0.166667,
            353.4247741699219,
            -23.561649322509766,
            0.13089805841445923,
            0.00872653629630804,
          ],
          [
            0.2,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
        ],
      },
      {
        target: 'backGroundController',
        type: 'Transform',
        property: 'localRotation.w',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            1.0,
          ],
          [
            0.0,
            -0.0635683462023735,
            0.002118944888934493,
            -0.0012141464976593852,
            1.0,
          ],
          [
            0.033333,
            1.829802393913269,
            -0.06311236321926117,
            -0.001284778001718223,
            0.9999595284461975,
          ],
          [
            0.066667,
            -3.4367127418518066,
            0.17343157529830933,
            0.0006070731324143708,
            0.9999143481254578,
          ],
          [
            0.1,
            2.184659242630005,
            -0.12850461900234222,
            0.0007134673069231212,
            1.0,
          ],
          [
            0.133333,
            0.0,
            0.017139317467808723,
            -0.00057131057837978,
            0.9999619126319885,
          ],
          [
            0.166667,
            -0.514179527759552,
            0.03427863493561745,
            0.00057131057837978,
            0.9999619126319885,
          ],
          [
            0.2,
            0.0,
            0.0,
            0.0,
            1.0,
          ],
        ],
      },
      {
        target: 'backGroundController',
        type: 'Transform',
        property: 'localScale.x',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            1.0,
          ],
          [
            0.0,
            -303.7496643066406,
            20.24997901916504,
            0.8999990820884705,
            1.0,
          ],
          [
            0.066667,
            2362.497802734375,
            -119.24989318847656,
            -0.4499996602535248,
            1.059999942779541,
          ],
          [
            0.1,
            -1653.747802734375,
            93.37489318847656,
            -0.5249996185302734,
            1.0,
          ],
          [
            0.133333,
            126.56236267089844,
            -16.874980926513672,
            0.1874997466802597,
            1.024999976158142,
          ],
          [
            0.2,
            0.0,
            0.0,
            0.0,
            1.0,
          ],
        ],
      },
      {
        target: 'backGroundController',
        type: 'Transform',
        property: 'localScale.y',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            1.0,
          ],
          [
            0.0,
            -303.7496643066406,
            20.24997901916504,
            0.8999990820884705,
            1.0,
          ],
          [
            0.066667,
            2362.497802734375,
            -119.24989318847656,
            -0.4499996602535248,
            1.059999942779541,
          ],
          [
            0.1,
            -1653.747802734375,
            93.37489318847656,
            -0.5249996185302734,
            1.0,
          ],
          [
            0.133333,
            126.56236267089844,
            -16.874980926513672,
            0.1874997466802597,
            1.024999976158142,
          ],
          [
            0.2,
            0.0,
            0.0,
            0.0,
            1.0,
          ],
        ],
      },
      {
        target: 'backGroundController',
        type: 'Transform',
        property: 'localScale.z',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            1.0,
          ],
          [
            0.0,
            -303.7496643066406,
            20.24997901916504,
            0.8999990820884705,
            1.0,
          ],
          [
            0.066667,
            2362.497802734375,
            -119.24989318847656,
            -0.4499996602535248,
            1.059999942779541,
          ],
          [
            0.1,
            -1653.747802734375,
            93.37489318847656,
            -0.5249996185302734,
            1.0,
          ],
          [
            0.133333,
            126.56236267089844,
            -16.874980926513672,
            0.1874997466802597,
            1.024999976158142,
          ],
          [
            0.2,
            0.0,
            0.0,
            0.0,
            1.0,
          ],
        ],
      },
    ],
  },
  RunFast: {
    clipPid: 2834,
    name: 'runfast',
    duration: 1.033333,
    sampleRate: 30.0,
    loop: false,
    wrapMode: 0,
    events: [
      {
        time: 1.033333,
        functionName: 'AnimationEventBackgoundEffectFinish',
        data: 'RunFast',
      },
    ],
    channels: [
      {
        target: 'backGroundController',
        type: 'Transform',
        property: 'localScale.x',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            1.0,
          ],
          [
            0.0,
            -15.525006294250488,
            2.587501049041748,
            1.950000286102295,
            1.0,
          ],
          [
            0.166667,
            26.36720848083496,
            -6.750003337860107,
            1.5187500715255737,
            1.3250000476837158,
          ],
          [
            0.3,
            -21.72654914855957,
            3.1781227588653564,
            1.1249998807907104,
            1.4700000286102295,
          ],
          [
            0.433333,
            41.13276290893555,
            -8.099990844726562,
            0.8137500882148743,
            1.625,
          ],
          [
            0.566667,
            25.250179290771484,
            1.2999752759933472,
            0.8474995493888855,
            1.687000036239624,
          ],
          [
            0.666667,
            -23.500110626220703,
            8.700018882751465,
            1.8649998903274536,
            1.809999942779541,
          ],
          [
            0.766667,
            -2.812497615814209,
            3.3749969005584717,
            2.900000810623169,
            2.059999942779541,
          ],
          [
            0.9,
            -34.999942779541016,
            6.999989986419678,
            3.6500003337860107,
            2.5,
          ],
          [
            1.0,
            0.0,
            0.0,
            0.0,
            2.9000000953674316,
          ],
        ],
      },
      {
        target: 'backGroundController',
        type: 'Transform',
        property: 'localScale.y',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            1.0,
          ],
          [
            0.0,
            -15.525006294250488,
            2.587501049041748,
            1.950000286102295,
            1.0,
          ],
          [
            0.166667,
            26.36720848083496,
            -6.750003337860107,
            1.5187500715255737,
            1.3250000476837158,
          ],
          [
            0.3,
            -21.72654914855957,
            3.1781227588653564,
            1.1249998807907104,
            1.4700000286102295,
          ],
          [
            0.433333,
            41.13276290893555,
            -8.099990844726562,
            0.8137500882148743,
            1.625,
          ],
          [
            0.566667,
            25.250179290771484,
            1.2999752759933472,
            0.8474995493888855,
            1.687000036239624,
          ],
          [
            0.666667,
            -23.500110626220703,
            8.700018882751465,
            1.8649998903274536,
            1.809999942779541,
          ],
          [
            0.766667,
            -2.812497615814209,
            3.3749969005584717,
            2.900000810623169,
            2.059999942779541,
          ],
          [
            0.9,
            -34.999942779541016,
            6.999989986419678,
            3.6500003337860107,
            2.5,
          ],
          [
            1.0,
            0.0,
            0.0,
            0.0,
            2.9000000953674316,
          ],
        ],
      },
      {
        target: 'backGroundController',
        type: 'Transform',
        property: 'localScale.z',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.0,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.166667,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.3,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.433333,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.566667,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.666667,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.766667,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.9,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            1.0,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
        ],
      },
      {
        target: 'backGroundController',
        type: 'RectTransform',
        property: 'anchoredPosition.x',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.0,
            61497.890625,
            -10249.6494140625,
            -973.7999877929688,
            0.0,
          ],
          [
            0.166667,
            -130536.5390625,
            30216.9375,
            734.4749755859375,
            -162.3000030517578,
          ],
          [
            0.3,
            -75157.0390625,
            5428.12548828125,
            1830.375,
            163.39999389648438,
          ],
          [
            0.433333,
            91659.40625,
            -26835.001953125,
            -730.5,
            325.79998779296875,
          ],
          [
            0.566667,
            383349.875,
            -41524.99609375,
            -2997.99951171875,
            -31.399999618530273,
          ],
          [
            0.666667,
            -275450.28125,
            62690.03515625,
            197.5010986328125,
            -363.1000061035156,
          ],
          [
            0.766667,
            -368606.21875,
            54847.48046875,
            4472.0009765625,
            8.100000381469727,
          ],
          [
            0.9,
            579299.6875,
            -115859.96875,
            -560.9990234375,
            705.7000122070312,
          ],
          [
            1.0,
            0.0,
            0.0,
            0.0,
            70.30000305175781,
          ],
        ],
      },
      {
        target: 'backGroundController',
        type: 'RectTransform',
        property: 'anchoredPosition.y',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.0,
            46614.953125,
            -7769.1591796875,
            -949.3200073242188,
            0.0,
          ],
          [
            0.166667,
            -166137.71875,
            31863.14453125,
            345.5399475097656,
            -158.22000122070312,
          ],
          [
            0.3,
            192041.75,
            -38045.81640625,
            -18.30010986328125,
            60.5,
          ],
          [
            0.433333,
            -256767.171875,
            47400.93359375,
            78.375,
            -163.10000610351562,
          ],
          [
            0.566667,
            584357.1875,
            -86529.4609375,
            -975.6244506835938,
            81.4000015258789,
          ],
          [
            0.666667,
            -622167.9375,
            92558.7890625,
            -750.799072265625,
            -297.1000061035156,
          ],
          [
            0.766667,
            387239.09375,
            -75537.9453125,
            -904.0745849609375,
            -68.76000213623047,
          ],
          [
            0.9,
            -369677.28125,
            73935.4765625,
            -394.7755126953125,
            -614.2999877929688,
          ],
          [
            1.0,
            0.0,
            0.0,
            0.0,
            -284.1000061035156,
          ],
        ],
      },
      {
        target: 'BlackMask',
        type: 'Image',
        property: 'm_Color.a',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.0,
            3.189981460571289,
            -2.445652484893799,
            0.0,
            0.0,
          ],
          [
            0.766667,
            -26.367191314697266,
            14.062500953674316,
            1.8750001192092896,
            0.0,
          ],
          [
            1.033333,
            0.0,
            0.0,
            0.0,
            1.0,
          ],
        ],
      },
      {
        target: 'suduxian',
        type: 'GameObject',
        property: 'm_IsActive',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            1.0,
          ],
          [
            0.0,
            0.0,
            0.0,
            0.0,
            1.0,
          ],
        ],
      },
    ],
  },
  Fire: {
    clipPid: 2826,
    name: 'Fire',
    duration: 0.2,
    sampleRate: 30.0,
    loop: false,
    wrapMode: 0,
    events: [
      {
        time: 0.2,
        functionName: 'AnimationEventBackgoundEffectFinish',
        data: 'Fire',
      },
    ],
    channels: [
      {
        target: 'backGroundController',
        type: 'Transform',
        property: 'localRotation.x',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.0,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.033333,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.066667,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.1,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.133333,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.166667,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.2,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
        ],
      },
      {
        target: 'backGroundController',
        type: 'Transform',
        property: 'localRotation.y',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.0,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.033333,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.066667,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.1,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.133333,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.166667,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.2,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
        ],
      },
      {
        target: 'backGroundController',
        type: 'Transform',
        property: 'localRotation.z',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.0,
            -58.906883239746094,
            1.9635615348815918,
            0.26179608702659607,
            0.0,
          ],
          [
            0.033333,
            -176.7039031982422,
            3.9265666007995605,
            0.19634395837783813,
            0.00872653629630804,
          ],
          [
            0.066667,
            589.02978515625,
            -27.488021850585938,
            -0.13089802861213684,
            0.013089597225189209,
          ],
          [
            0.1,
            -824.6466064453125,
            39.268856048583984,
            4.470348358154297e-08,
            1.8078778999828984e-15,
          ],
          [
            0.133333,
            883.5535888671875,
            -45.15936279296875,
            -0.13089807331562042,
            0.013089597225189209,
          ],
          [
            0.166667,
            -412.3261413574219,
            27.4884033203125,
            -0.19634398818016052,
            -0.00872653629630804,
          ],
          [
            0.2,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
        ],
      },
      {
        target: 'backGroundController',
        type: 'Transform',
        property: 'localRotation.w',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            1.0,
          ],
          [
            0.0,
            -0.12794135510921478,
            0.004264708608388901,
            -0.0011426209239289165,
            1.0,
          ],
          [
            0.033333,
            1.9263619184494019,
            -0.06847678124904633,
            -0.001284778001718223,
            0.9999619126319885,
          ],
          [
            0.066667,
            -4.111020088195801,
            0.19698137044906616,
            0.0005713103455491364,
            0.9999143481254578,
          ],
          [
            0.1,
            4.111021995544434,
            -0.2141207605600357,
            -3.4924596548080444e-10,
            1.0,
          ],
          [
            0.133333,
            -1.9263628721237183,
            0.12415946274995804,
            -0.00057131057837978,
            0.9999143481254578,
          ],
          [
            0.166667,
            0.12794138491153717,
            -0.008529425598680973,
            0.0012847782345488667,
            0.9999619126319885,
          ],
          [
            0.2,
            0.0,
            0.0,
            0.0,
            1.0,
          ],
        ],
      },
      {
        target: 'backGroundController',
        type: 'Transform',
        property: 'localScale.x',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            1.0,
          ],
          [
            0.0,
            40.500274658203125,
            -1.3500092029571533,
            0.8999990820884705,
            1.0,
          ],
          [
            0.033333,
            -931.5,
            32.40000915527344,
            0.9449993968009949,
            1.0299999713897705,
          ],
          [
            0.066667,
            1781.9996337890625,
            -89.0999755859375,
            -5.960464477539063e-08,
            1.062999963760376,
          ],
          [
            0.1,
            -1781.998779296875,
            89.09996795654297,
            -1.1920928955078125e-07,
            1.0299999713897705,
          ],
          [
            0.133333,
            931.5000610351562,
            -60.74998474121094,
            -1.1920928955078125e-07,
            1.062999963760376,
          ],
          [
            0.166667,
            -40.50028991699219,
            2.700019121170044,
            -0.9449995160102844,
            1.0299999713897705,
          ],
          [
            0.2,
            0.0,
            0.0,
            0.0,
            1.0,
          ],
        ],
      },
      {
        target: 'backGroundController',
        type: 'Transform',
        property: 'localScale.y',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            1.0,
          ],
          [
            0.0,
            40.500274658203125,
            -1.3500092029571533,
            0.8999990820884705,
            1.0,
          ],
          [
            0.033333,
            -931.5,
            32.40000915527344,
            0.9449993968009949,
            1.0299999713897705,
          ],
          [
            0.066667,
            1781.9996337890625,
            -89.0999755859375,
            -5.960464477539063e-08,
            1.062999963760376,
          ],
          [
            0.1,
            -1781.998779296875,
            89.09996795654297,
            -1.1920928955078125e-07,
            1.0299999713897705,
          ],
          [
            0.133333,
            931.5000610351562,
            -60.74998474121094,
            -1.1920928955078125e-07,
            1.062999963760376,
          ],
          [
            0.166667,
            -40.50028991699219,
            2.700019121170044,
            -0.9449995160102844,
            1.0299999713897705,
          ],
          [
            0.2,
            0.0,
            0.0,
            0.0,
            1.0,
          ],
        ],
      },
      {
        target: 'backGroundController',
        type: 'Transform',
        property: 'localScale.z',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.0,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.033333,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.066667,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.1,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.133333,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.166667,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.2,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
        ],
      },
      {
        target: 'backGroundController',
        type: 'RectTransform',
        property: 'anchoredPosition.x',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.0,
            269999.96875,
            -8999.9990234375,
            329.9999694824219,
            0.0,
          ],
          [
            0.033333,
            -1390499.75,
            55349.99609375,
            629.9999389648438,
            11.0,
          ],
          [
            0.066667,
            2254500.25,
            -112500.0,
            -315.0000915527344,
            42.0,
          ],
          [
            0.1,
            -1748249.375,
            96074.984375,
            -300.0001525878906,
            -10.0,
          ],
          [
            0.133333,
            681750.0,
            -43199.99609375,
            277.4998779296875,
            22.0,
          ],
          [
            0.166667,
            -67500.0078125,
            4500.00048828125,
            -330.0000305175781,
            8.5,
          ],
          [
            0.2,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
        ],
      },
      {
        target: 'backGroundController',
        type: 'RectTransform',
        property: 'anchoredPosition.y',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.0,
            0.0,
            0.0,
            29.999998092651367,
            0.0,
          ],
          [
            0.033333,
            -67500.0,
            2250.0,
            29.999998092651367,
            1.0,
          ],
          [
            0.066667,
            40500.03125,
            -3600.001220703125,
            -45.000003814697266,
            2.0,
          ],
          [
            0.1,
            236249.90625,
            -8774.998046875,
            -149.99998474121094,
            -2.0,
          ],
          [
            0.133333,
            -357750.0,
            18900.001953125,
            52.500030517578125,
            -8.0,
          ],
          [
            0.166667,
            148500.03125,
            -9900.0009765625,
            120.00001525878906,
            1.5,
          ],
          [
            0.2,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
        ],
      },
    ],
  },
  BlackScale: {
    clipPid: 2820,
    name: 'BlackScale',
    duration: 2.166667,
    sampleRate: 30.0,
    loop: false,
    wrapMode: 0,
    events: [
      {
        time: 2.166667,
        functionName: 'AnimationEventBackgoundEffectFinish',
        data: 'BlackScale',
      },
    ],
    channels: [
      {
        target: 'backGroundController',
        type: 'Transform',
        property: 'localScale.x',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            4.125,
          ],
          [
            0.0,
            0.792934238910675,
            -2.428415536880493,
            -0.7448786497116089,
            4.125,
          ],
          [
            1.233333,
            0.0,
            0.0,
            0.0,
            1.0,
          ],
        ],
      },
      {
        target: 'backGroundController',
        type: 'Transform',
        property: 'localScale.y',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            4.125,
          ],
          [
            0.0,
            0.8364394903182983,
            -2.553565263748169,
            -0.6567038297653198,
            4.125,
          ],
          [
            1.233333,
            0.0,
            0.0,
            0.0,
            1.0,
          ],
        ],
      },
      {
        target: 'backGroundController',
        type: 'Transform',
        property: 'localScale.z',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.0,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            1.233333,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
        ],
      },
      {
        target: 'backGroundController',
        type: 'Image',
        property: 'm_Color.r',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.0,
            0.0,
            0.0,
            0.4615384340286255,
            0.0,
          ],
          [
            2.166667,
            0.0,
            0.0,
            0.0,
            1.0,
          ],
        ],
      },
      {
        target: 'backGroundController',
        type: 'Image',
        property: 'm_Color.g',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.0,
            0.0,
            0.0,
            0.4615384340286255,
            0.0,
          ],
          [
            2.166667,
            0.0,
            0.0,
            0.0,
            1.0,
          ],
        ],
      },
      {
        target: 'backGroundController',
        type: 'Image',
        property: 'm_Color.b',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
          [
            0.0,
            0.0,
            0.0,
            0.4615384340286255,
            0.0,
          ],
          [
            2.166667,
            0.0,
            0.0,
            0.0,
            1.0,
          ],
        ],
      },
      {
        target: 'backGroundController',
        type: 'RectTransform',
        property: 'anchoredPosition.y',
        keys: [
          [
            -3.4e38,
            0.0,
            0.0,
            0.0,
            -481.5,
          ],
          [
            0.0,
            0.0,
            0.0,
            390.4053955078125,
            -481.5,
          ],
          [
            1.233333,
            0.0,
            0.0,
            0.0,
            0.0,
          ],
        ],
      },
    ],
  },
};

/** Cues that drive the single native Animator. Order is fixed by DecodeLine. */
export const NATIVE_FX_CUES = Object.freeze([
  // raw 1 -- leaving line: BlackMask1 fades BlackMask alpha 0 -> 1 in 1.0s.
  Object.freeze({
    rawLine: 1, compiledLine: 12, phase: 'dialogueBoxDisappear', tag: '<黑屏1>', clip: 'BlackMask1', clipPid: 2816, delaySeconds: 0, speed: 1,
  }),
  // raw 4 -- Shake at line start; BlackMask1 when the box disappears.
  Object.freeze({
    rawLine: 4, compiledLine: 28, phase: 'lineStart', tag: '<震屏>', clip: 'Shake', clipPid: 2829, delaySeconds: 0, speed: 1,
  }),
  Object.freeze({
    rawLine: 4, compiledLine: 28, phase: 'dialogueBoxDisappear', tag: '<黑屏1>', clip: 'BlackMask1', clipPid: 2816, delaySeconds: 0, speed: 1,
  }),
  Object.freeze({
    rawLine: 5, compiledLine: 34, phase: 'lineStart', tag: '<拉伸>', clip: 'BlackScale', clipPid: 2820, delaySeconds: 0, speed: 1,
  }),
  Object.freeze({
    rawLine: 6, compiledLine: 40, phase: 'lineStart', tag: '<震屏>', clip: 'Shake', clipPid: 2829, delaySeconds: 0, speed: 1,
  }),
  Object.freeze({
    rawLine: 6, compiledLine: 40, phase: 'dialogueBoxDisappear', tag: '<黑屏1>', clip: 'BlackMask1', clipPid: 2816, delaySeconds: 0, speed: 1,
  }),
  Object.freeze({
    rawLine: 7, compiledLine: 46, phase: 'lineStart', tag: '<黑屏2>', clip: 'BlackMask2', clipPid: 2817, delaySeconds: 0, speed: 1,
  }),
  Object.freeze({
    rawLine: 8, compiledLine: 58, phase: 'lineStart', tag: '<黑屏2>', clip: 'BlackMask2', clipPid: 2817, delaySeconds: 0, speed: 1,
  }),
  Object.freeze({
    rawLine: 11, compiledLine: 70, phase: 'dialogueBoxDisappear', tag: '<快跑>', clip: 'RunFast', clipPid: 2834, delaySeconds: 0, speed: 1,
  }),
  Object.freeze({
    rawLine: 12, compiledLine: 78, phase: 'lineStart', tag: '<黑屏2>0,4</黑屏2>', clip: 'BlackMask2', clipPid: 2817, delaySeconds: 0, speed: 4,
  }),
  Object.freeze({
    rawLine: 12, compiledLine: 78, phase: 'lineStart', tag: '<开火>', clip: 'Fire', clipPid: 2826, delaySeconds: 0, speed: 1,
  }),
  Object.freeze({
    rawLine: 13, compiledLine: 82, phase: 'lineStart', tag: '<开火>', clip: 'Fire', clipPid: 2826, delaySeconds: 0, speed: 1,
  }),
  Object.freeze({
    rawLine: 13, compiledLine: 82, phase: 'dialogueBoxDisappear', tag: '<黑点1>', clip: 'BlackPoint1', clipPid: 2818, delaySeconds: 0, speed: 1,
  }),
  Object.freeze({
    rawLine: 14, compiledLine: 88, phase: 'lineStart', tag: '<黑点2>', clip: 'BlackPoint2', clipPid: 2819, delaySeconds: 0, speed: 1,
  }),
] as const);

export interface PrologueBackgroundBin {
  readonly id: number;
  readonly profile: string;
  readonly mirror: string;
}

export interface PrologueAudioCueBase {
  readonly channel: 'BGM' | 'SE1' | 'SE2';
  readonly name: string;
  readonly mirrored: boolean;
  readonly url: string;
  readonly compiledLine: number;
}

export interface PrologueEffectRef {
  readonly tag: string;
  readonly kind: string;
  readonly state?: string;
  readonly clipPid?: number;
  readonly nativeClip?: NativeClipName;
  readonly delaySeconds?: number;
  readonly speed?: number;
  readonly parameter?: string;
}

export interface PrologueRawEffectRow {
  readonly rawLine: number;
  readonly compiledLines: readonly number[];
  readonly bin?: PrologueBackgroundBin;
  readonly frame?: number;
  readonly listEffect1: readonly PrologueEffectRef[];
  readonly listEffect2: readonly PrologueEffectRef[];
  readonly audio: readonly PrologueAudioCueBase[];
}

export const PROLOGUE_RAW_EFFECT_TABLE: readonly PrologueRawEffectRow[] = Object.freeze([
  {
    rawLine: 1,
    compiledLines: [
      6,
      8,
      10,
      12,
      14,
    ],
    bin: {
      id: 9,
      profile: 'black',
      mirror: '/images/background/black.png',
    },
    listEffect1: [
      {
        tag: '<黑屏1>',
        kind: 'nativeAnimatorClip',
        state: 'BlackMask1',
        clipPid: 2816,
        nativeClip: 'BlackMask1',
      },
    ],
    listEffect2: [],
    audio: [
      {
        channel: 'BGM',
        name: 'BGM_Empty',
        mirrored: true,
        url: '/audio/bgm/BGM_Empty.m4a',
        compiledLine: 8,
      },
      {
        channel: 'SE1',
        name: 'Heartbeat',
        mirrored: true,
        url: '/audio/se/Heartbeat.m4a',
        compiledLine: 10,
      },
    ],
  },
  {
    rawLine: 2,
    compiledLines: [
      16,
      18,
      20,
    ],
    bin: {
      id: 11,
      profile: '掐脖子',
      mirror: '/images/background/掐脖子.png',
    },
    listEffect1: [],
    listEffect2: [
      {
        tag: '<睁眼>',
        kind: 'nativeAnimatorClip',
        state: 'BlackEyes',
        clipPid: 2815,
      },
      {
        tag: '<火花>',
        kind: 'spark',
        parameter: '1.7',
        delaySeconds: 1.7,
      },
    ],
    audio: [
      {
        channel: 'SE1',
        name: 'm4a1_015',
        mirrored: true,
        url: '/audio/se/m4a1_015.m4a',
        compiledLine: 18,
      },
    ],
  },
  {
    rawLine: 3,
    compiledLines: [
      22,
      24,
    ],
    listEffect1: [],
    listEffect2: [],
    audio: [
      {
        channel: 'BGM',
        name: 'BGM_Sad',
        mirrored: true,
        url: '/audio/bgm/BGM_Sad.m4a',
        compiledLine: 22,
      },
    ],
  },
  {
    rawLine: 4,
    compiledLines: [
      26,
      28,
      30,
    ],
    listEffect1: [
      {
        tag: '<黑屏1>',
        kind: 'nativeAnimatorClip',
        state: 'BlackMask1',
        clipPid: 2816,
        nativeClip: 'BlackMask1',
      },
    ],
    listEffect2: [
      {
        tag: '<震屏>',
        kind: 'nativeAnimatorClip',
        state: 'Shake',
        clipPid: 2829,
        nativeClip: 'Shake',
      },
    ],
    audio: [
      {
        channel: 'SE1',
        name: 'Rope',
        mirrored: true,
        url: '/audio/se/Rope.m4a',
        compiledLine: 26,
      },
      {
        channel: 'SE2',
        name: 'm4a1_013a',
        mirrored: false,
        url: '/audio/se/m4a1_013a.m4a',
        compiledLine: 26,
      },
    ],
  },
  {
    rawLine: 5,
    compiledLines: [
      32,
      34,
      36,
    ],
    bin: {
      id: 12,
      profile: '打海猫',
      mirror: '/images/background/打海猫.png',
    },
    listEffect1: [],
    listEffect2: [
      {
        tag: '<拉伸>',
        kind: 'nativeAnimatorClip',
        state: 'BlackScale',
        clipPid: 2820,
        nativeClip: 'BlackScale',
      },
    ],
    audio: [],
  },
  {
    rawLine: 6,
    compiledLines: [
      38,
      40,
    ],
    listEffect1: [
      {
        tag: '<黑屏1>',
        kind: 'nativeAnimatorClip',
        state: 'BlackMask1',
        clipPid: 2816,
        nativeClip: 'BlackMask1',
      },
      {
        tag: '<关闭火花>',
        kind: 'destroySpark',
      },
    ],
    listEffect2: [
      {
        tag: '<震屏>',
        kind: 'nativeAnimatorClip',
        state: 'Shake',
        clipPid: 2829,
        nativeClip: 'Shake',
      },
    ],
    audio: [
      {
        channel: 'SE1',
        name: 'Rope',
        mirrored: true,
        url: '/audio/se/Rope.m4a',
        compiledLine: 38,
      },
      {
        channel: 'SE2',
        name: 'm4a1_013b',
        mirrored: false,
        url: '/audio/se/m4a1_013b.m4a',
        compiledLine: 38,
      },
    ],
  },
  {
    rawLine: 7,
    compiledLines: [
      42,
      44,
      46,
      48,
      50,
      52,
    ],
    frame: 2,
    bin: {
      id: 20,
      profile: 'StoryCG5',
      mirror: '/images/background/storycg5.png',
    },
    listEffect1: [],
    listEffect2: [
      {
        tag: '<黑屏2>',
        kind: 'nativeAnimatorClip',
        state: 'BlackMask2',
        clipPid: 2817,
        nativeClip: 'BlackMask2',
      },
      {
        tag: '<刮花>',
        kind: 'scratch',
      },
      {
        tag: '<平移>',
        kind: 'translation',
      },
    ],
    audio: [
      {
        channel: 'SE1',
        name: 'Battlefield',
        mirrored: true,
        url: '/audio/se/Battlefield.m4a',
        compiledLine: 44,
      },
    ],
  },
  {
    rawLine: 8,
    compiledLines: [
      54,
      56,
      58,
    ],
    bin: {
      id: 12,
      profile: '打海猫',
      mirror: '/images/background/打海猫.png',
    },
    listEffect1: [],
    listEffect2: [
      {
        tag: '<黑屏2>',
        kind: 'nativeAnimatorClip',
        state: 'BlackMask2',
        clipPid: 2817,
        nativeClip: 'BlackMask2',
      },
      {
        tag: '<火花>',
        kind: 'spark',
        parameter: '',
        delaySeconds: 0,
      },
    ],
    audio: [
      {
        channel: 'SE1',
        name: 'Rope',
        mirrored: true,
        url: '/audio/se/Rope.m4a',
        compiledLine: 56,
      },
    ],
  },
  {
    rawLine: 9,
    compiledLines: [
      60,
      62,
      64,
    ],
    listEffect1: [],
    listEffect2: [
      {
        tag: '<打海猫2>',
        kind: 'hitSeaCat',
      },
    ],
    audio: [
      {
        channel: 'BGM',
        name: 'BGM_Empty',
        mirrored: true,
        url: '/audio/bgm/BGM_Empty.m4a',
        compiledLine: 60,
      },
      {
        channel: 'SE1',
        name: 'Select',
        mirrored: true,
        url: '/audio/se/Select.m4a',
        compiledLine: 62,
      },
    ],
  },
  {
    rawLine: 10,
    compiledLines: [
      66,
    ],
    listEffect1: [],
    listEffect2: [],
    audio: [],
  },
  {
    rawLine: 11,
    compiledLines: [
      68,
      70,
    ],
    listEffect1: [
      {
        tag: '<快跑>',
        kind: 'nativeAnimatorClip',
        state: 'RunFast',
        clipPid: 2834,
        nativeClip: 'RunFast',
      },
      {
        tag: '<关闭火花>',
        kind: 'destroySpark',
      },
    ],
    listEffect2: [],
    audio: [
      {
        channel: 'SE1',
        name: 'RunStep',
        mirrored: true,
        url: '/audio/se/RunStep.m4a',
        compiledLine: 68,
      },
    ],
  },
  {
    rawLine: 12,
    compiledLines: [
      72,
      74,
      76,
      78,
      80,
    ],
    bin: {
      id: 14,
      profile: 'M16开枪',
      mirror: '/images/background/m16开枪.png',
    },
    listEffect1: [],
    listEffect2: [
      {
        tag: '<黑屏2>0,4</黑屏2>',
        kind: 'nativeAnimatorClip',
        state: 'BlackMask2',
        clipPid: 2817,
        nativeClip: 'BlackMask2',
        delaySeconds: 0,
        speed: 4,
      },
      {
        tag: '<开火>',
        kind: 'nativeAnimatorClip',
        state: 'Fire',
        clipPid: 2826,
        nativeClip: 'Fire',
      },
    ],
    audio: [
      {
        channel: 'SE1',
        name: 'MachineGunBurst',
        mirrored: true,
        url: '/audio/se/MachineGunBurst.m4a',
        compiledLine: 76,
      },
      {
        channel: 'BGM',
        name: 'BGM_Danger',
        mirrored: true,
        url: '/audio/bgm/BGM_Danger.m4a',
        compiledLine: 74,
      },
    ],
  },
  {
    rawLine: 13,
    compiledLines: [
      82,
      84,
    ],
    listEffect1: [
      {
        tag: '<黑点1>',
        kind: 'nativeAnimatorClip',
        state: 'BlackPoint1',
        clipPid: 2818,
        nativeClip: 'BlackPoint1',
      },
    ],
    listEffect2: [
      {
        tag: '<开火>',
        kind: 'nativeAnimatorClip',
        state: 'Fire',
        clipPid: 2826,
        nativeClip: 'Fire',
      },
    ],
    audio: [
      {
        channel: 'SE1',
        name: 'MachineGunBurst',
        mirrored: true,
        url: '/audio/se/MachineGunBurst.m4a',
        compiledLine: 82,
      },
      {
        channel: 'SE2',
        name: 'TiexueDie',
        mirrored: false,
        url: '/audio/se/TiexueDie.m4a',
        compiledLine: 82,
      },
    ],
  },
  {
    rawLine: 14,
    compiledLines: [
      86,
      88,
    ],
    bin: {
      id: 15,
      profile: '室内战斗',
      mirror: '/images/background/室内战斗.png',
    },
    listEffect1: [],
    listEffect2: [
      {
        tag: '<黑点2>',
        kind: 'nativeAnimatorClip',
        state: 'BlackPoint2',
        clipPid: 2819,
        nativeClip: 'BlackPoint2',
      },
    ],
    audio: [],
  },
  {
    rawLine: 15,
    compiledLines: [
      90,
    ],
    listEffect1: [],
    listEffect2: [],
    audio: [],
  },
  {
    rawLine: 16,
    compiledLines: [
      92,
    ],
    listEffect1: [],
    listEffect2: [],
    audio: [],
  },
  {
    rawLine: 17,
    compiledLines: [
      94,
    ],
    listEffect1: [],
    listEffect2: [],
    audio: [],
  },
  {
    rawLine: 18,
    compiledLines: [
      96,
    ],
    listEffect1: [],
    listEffect2: [],
    audio: [],
  },
  {
    rawLine: 19,
    compiledLines: [
      98,
    ],
    listEffect1: [],
    listEffect2: [],
    audio: [],
  },
  {
    rawLine: 20,
    compiledLines: [
      100,
    ],
    listEffect1: [],
    listEffect2: [],
    audio: [],
  },
]);

export type PrologueAudioCue = PrologueAudioCueBase & { readonly rawLine: number };

export const PROLOGUE_AUDIO_CUES: readonly PrologueAudioCue[] = Object.freeze(
  PROLOGUE_RAW_EFFECT_TABLE.flatMap((line) => line.audio.map((cue) => Object.freeze({
    ...cue,
    rawLine: line.rawLine,
  }))),
);

/** `<SE2>` cues dropped by the mirror converter (all files exist in public/audio/se). */
export const MISSING_MIRROR_SFX = Object.freeze(
  PROLOGUE_AUDIO_CUES.filter((cue) => !cue.mirrored),
);

/**
 * Installed raw `0-4-1.txt` is NOT byte/content-identical to `startavg/start0.txt`:
 * first 19 lines match, line 20 adds `<黑屏1>`, and lines 21-26 are extra.
 */
export interface PrologueExtendedRow {
  readonly rawLine: number;
  readonly differsFromStart0?: string;
  readonly compiledLines?: readonly number[];
  readonly bin?: PrologueBackgroundBin;
  readonly listEffect1: readonly PrologueEffectRef[];
  readonly listEffect2: readonly PrologueEffectRef[];
  readonly commBox?: string;
}

export const RAW_0_4_1_DELTA: readonly PrologueExtendedRow[] = Object.freeze([
  {
    rawLine: 20,
    differsFromStart0: 'adds <黑屏1> before the text',
    listEffect1: [
      {
        tag: '<黑屏1>',
        kind: 'nativeAnimatorClip',
        state: 'BlackMask1',
        clipPid: 2816,
        nativeClip: 'BlackMask1',
      },
    ],
    listEffect2: [],
  },
  {
    rawLine: 21,
    compiledLines: [
      102,
      104,
    ],
    bin: {
      id: 10,
      profile: 'White',
      mirror: '/images/background/white.png',
    },
    listEffect1: [],
    listEffect2: [
      {
        tag: '<黑屏2>',
        kind: 'nativeAnimatorClip',
        state: 'BlackMask2',
        clipPid: 2817,
        nativeClip: 'BlackMask2',
      },
    ],
  },
  {
    rawLine: 22,
    compiledLines: [
      106,
    ],
    listEffect1: [],
    listEffect2: [],
    commBox: '<通讯框>',
  },
  {
    rawLine: 23,
    compiledLines: [
      108,
      110,
    ],
    listEffect1: [],
    listEffect2: [],
  },
  {
    rawLine: 24,
    compiledLines: [
      112,
    ],
    listEffect1: [],
    listEffect2: [],
    commBox: '<通讯框>',
  },
  {
    rawLine: 25,
    compiledLines: [
      114,
      116,
    ],
    listEffect1: [],
    listEffect2: [],
  },
  {
    rawLine: 26,
    compiledLines: [
      118,
    ],
    listEffect1: [],
    listEffect2: [],
  },
]);

/** Control point right-values at key times for quick inspection/tests. */
export function nativeKeyValues(
  clip: NativeClipName,
  target: string,
  property: string,
): readonly (readonly [number, number])[] {
  const channel = NATIVE_CLIPS[clip].channels.find(
    (ch) => ch.target === target && ch.property === property,
  );
  if (!channel) {
    throw new Error(`Unknown native channel ${clip}:${target}.${property}`);
  }
  return channel.keys.map((key) => [key[0], key[4]] as const);
}

/** Evaluate one baked Unity AnimationClip float curve at clip-local seconds. */
export function sampleNativeCurve(keys: readonly NativeCurveKey[], timeSeconds: number): number {
  let chosen = keys[0];
  for (let i = 0; i < keys.length; i += 1) {
    if (keys[i][0] <= timeSeconds) {
      chosen = keys[i];
    } else {
      break;
    }
  }
  const dt = timeSeconds - chosen[0];
  const [, a, b, c, d] = chosen;
  return ((a * dt + b) * dt + c) * dt + d;
}

export type NativeChannelSample = Readonly<Record<string, number>>;

/**
 * Sample every channel of one clip. Keys are `${target}.${property}` e.g.
 * `backGroundController.localScale.x`, `backGroundController.anchoredPosition.x`,
 * `backGroundController.localRotation.z`, `BlackMask.m_Color.a`,
 * `suduxian.m_IsActive`.
 */
export function sampleNativeClip(clip: NativeClipName, timeSeconds: number): NativeChannelSample {
  const result: Record<string, number> = {};
  NATIVE_CLIPS[clip].channels.forEach((channel) => {
    result[`${channel.target}.${channel.property}`] = sampleNativeCurve(
      channel.keys,
      timeSeconds,
    );
  });
  return result;
}

/** Advance a clip clock at an Animator speed (effect.speed <= 0 means native default 1). */
export function nativeClipLocalTime(elapsedSeconds: number, speed = 0): number {
  return elapsedSeconds * (speed === 0 ? 1 : speed);
}

/** Quaternion (0,0,z,w) -> signed Z rotation in degrees. */
export function quaternionZDegrees(z: number, w: number): number {
  return (2 * Math.atan2(z, w) * 180) / Math.PI;
}

/** Nominal wall-clock duration of a native clip at a given effect speed. */
export function nativeClipWallDuration(clip: NativeClipName, speed = 0): number {
  return NATIVE_CLIPS[clip].duration / (speed === 0 ? 1 : speed);
}
