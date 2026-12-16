const montafon = ['Silvretta Montafon','silvretta-montafon']
const areas = [
  {name:'Nova', region:montafon, lat:46.9803, lon:9.994, height:2010,
    cams:[['Nova Stoba',10019,12],['Valisera Berg',24637,11]]},
  {name:'Hochjoch', region:montafon, lat:47.0748, lon:9.9628, height:1850,
    cams:[['Hochjochbahn',184,44],['Panoramabahn',8759,11]]},
  {name:'Bödele', region:['Bregenzerwald','boedele'], lat:47.413, lon:9.813, height:1400,
    cams:[['Seeblick',8451,44],['Lanklift',1069,44]]},
  {name:'Sonnenkopf', region:['Klostertal','sonnenkopf'], lat:47.1112, lon:10.056, height:1840,
    cams:[['Bergstation',174,44],['Riedkopf',8292,44]]}
]
const $ = selector => document.querySelector(selector)
const reload = $('#reload')
let day = 0
let forecast = []
const cards = areas.map(area => {
  const card = document.createElement('article')
  card.innerHTML = `
    <div class="bar title"><div><small>${area.region[0]}</small><h2>${area.name}</h2></div>
    <div class="height">${area.height.toLocaleString('de-DE')} m</div></div>
    <a class="camera" target="_blank" rel="noopener">
      <span class="placeholder">Bild wird geladen …</span>
      <span class="caption"></span>
    </a>
    <div class="switch"></div><div class="weather"></div>`
  $('section').append(card)
  const link = card.querySelector('a')
  const placeholder = card.querySelector('.placeholder')
  function show(index) {
    const [label,id,format] = area.cams[index]
    link.href = `https://www.bergfex.at/${area.region[1]}/webcams/c${id}/`
    link.setAttribute('aria-label',area.name+' – '+label+' auf bergfex öffnen')
    card.querySelector('.caption').textContent = label+'  ↗'
    card.querySelectorAll('button').forEach((btn,i)=>btn.setAttribute('aria-pressed',i===index))
    link.querySelector('img')?.remove()
    placeholder.textContent = 'Bild wird geladen …'
    const img = new Image()
    img.alt = 'Webcam '+label
    img.onerror = () => {
      if (img.isConnected) {
        placeholder.textContent = 'Webcam auf bergfex öffnen ↗'
        img.remove()
      }
    }
    img.onload = () => { if(img.isConnected) placeholder.textContent = '' }
    link.append(img)
    img.src = `https://images.bergfex.at/webcams/?id=${id}&2&format=${format}&t=${Math.floor(Date.now()/300000)}`
  }
  area.cams.forEach(([label],i)=>{
    const button = document.createElement('button')
    button.textContent = label
    button.onclick = ()=>show(i)
    card.querySelector('.switch').append(button)
  })
  return {weather:card.querySelector('.weather'), refresh:()=>show(
    card.querySelector('button:last-child[aria-pressed=true]') ? 1 : 0)}
})

function condition(code) {
  if (!Number.isFinite(code)) return 'Keine Angabe'
  if (code<4) return ['Klar','Meist klar','Teils bewölkt','Bedeckt'][code]
  if (code<50) return 'Nebel'
  if ([56,57,66,67].includes(code)) return 'Gefrierender Regen'
  if (code<60) return 'Nieselregen'
  if (code<70) return 'Regen'
  if (code<80) return 'Schneefall'
  if (code<85) return 'Regenschauer'
  if (code<90) return 'Schneeschauer'
  return 'Gewitter'
}
const num = (x,unit) => Number.isFinite(x) ? x.toLocaleString('de-DE',{maximumFractionDigits:unit===' cm'?1:0})+unit : '–'
function render() {
  cards.forEach(({weather},i)=>{
    const data = forecast[i]
    if (!data) {
      weather.textContent = reload.disabled ? 'Wetter wird geladen …' : 'Wetterdaten nicht verfügbar'
      return
    }
    const {current:c,daily:d} = data
    const temp = day ? num(d.temperature_2m_min[day],'°')+' / '+num(d.temperature_2m_max[day],'°') : num(c.temperature_2m,'°C')
    const wind = day ? d.wind_speed_10m_max[day] : c.wind_speed_10m
    weather.innerHTML = `<div><b>${temp}</b>${condition(day ? d.weather_code[day] : c.weather_code)}</div>
      <div><b>${num(wind,' km/h')}</b>${day?'Wind max.':'Wind'}</div>
      <div><b>${num(d.snowfall_sum[day],' cm')}</b>Neuschnee</div>`
  })
  const data = forecast.find(Boolean)
  $('p').textContent = reload.disabled ? 'Aktualisiere …' : !data ? 'Wetterabruf fehlgeschlagen. Bitte erneut aktualisieren.' :
    (day ? 'Tagesprognose · Tiefst- / Höchstwert · ' : 'Modellwerte · ')+
    data.daily.time[day].split('-').reverse().join('.')+(day?'':' · '+data.current.time.slice(11,16)+' Uhr')
}
async function refresh(){
  if (reload.disabled) return
  reload.disabled = true
  cards.forEach(card=>card.refresh())
  render()
  const query = new URLSearchParams({
    latitude:areas.map(a=>a.lat), longitude:areas.map(a=>a.lon), elevation:areas.map(a=>a.height),
    current:'temperature_2m,wind_speed_10m,weather_code',
    daily:'temperature_2m_min,temperature_2m_max,weather_code,wind_speed_10m_max,snowfall_sum',
    forecast_days:3, timezone:'Europe/Vienna'
  })
  try {
    const response = await fetch('https://api.open-meteo.com/v1/forecast?'+query,{signal:AbortSignal.timeout(12000),cache:'no-store'})
    if (!response.ok) throw Error(response.status)
    const result = await response.json()
    forecast = result.map(item=>item.current && item.daily?.time?.length>=3 ? item : null)
  } catch {
    forecast = []
  } finally {
    reload.disabled = false
    render()
  }
}
document.querySelectorAll('#days button').forEach((btn,i)=>btn.onclick=()=>{
  day=i
  document.querySelectorAll('#days button').forEach(b=>b.setAttribute('aria-pressed',b===btn))
  render()
})
reload.onclick=refresh
refresh()
setInterval(()=>{if(!document.hidden) refresh()}, 600000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden) refresh()})
