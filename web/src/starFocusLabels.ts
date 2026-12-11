import { ui } from './interfaceLocale'
// Journey data remains canonical; only rendered names follow the interface language.
export function journeyStopLabel(stop:{code:string;name:string}):string {
  const labels = {HOME:ui('Earth'),LUNA:ui('Moon'),VENUS:ui('Venus'),MARS:ui('Mars'),SATURN:ui('Saturn')} as Record<string,string>
  return Object.prototype.hasOwnProperty.call(labels,stop.code)?labels[stop.code]:stop.name
}
