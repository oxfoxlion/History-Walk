export type WeatherKind='clear'|'cloudy'|'rain'|'fog'|'snow'
export type WeatherState={kind:WeatherKind;hour:number;cycle:boolean;reset?:number}
export const DEFAULT_WEATHER:WeatherState={kind:'clear',hour:14,cycle:false}
export const WEATHER_OPTIONS:ReadonlyArray<{id:WeatherKind;label:string;icon:string}>=[
  {id:'clear',label:'晴天',icon:'☀'},{id:'cloudy',label:'陰天',icon:'☁'},{id:'rain',label:'雨天',icon:'☂'},{id:'fog',label:'霧天',icon:'≋'},{id:'snow',label:'雪天',icon:'❄'},
]
export function weatherClock(hour:number){const m=((Math.round(hour*60)%1440)+1440)%1440;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')}
