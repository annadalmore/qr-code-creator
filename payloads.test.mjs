import test from 'node:test'
import assert from 'node:assert/strict'
import QR from 'qrcode'
import { buildPayload, emptyForm, crc16Ccitt } from './src/lib/payloads.ts'

const make = (type, values) => buildPayload(type, { ...emptyForm, ...values })
const cases = {
  url: [{url:'https://example.org'}, 'https://example.org'],
  text: [{text:'Olá'}, 'Olá'],
  wifi: [{wifiSsid:'A;B',wifiPassword:'1234:5678',wifiHidden:true}, 'WIFI:T:WPA;S:A\\;B;P:1234\\:5678;H:true;;'],
  geo: [{geoAddress:'São Paulo & SP'}, 'https://www.google.com/maps/search/?api=1&query=S%C3%A3o%20Paulo%20%26%20SP'],
  phone: [{phoneNumber:'123'}, 'tel:123'],
  whatsapp: [{waNumber:'+55 11',waMessage:'Olá'}, 'https://wa.me/5511?text=Ol%C3%A1'],
  bitcoin: [{btcAddress:'demo'}, 'bitcoin:demo'],
  sms: [{smsNumber:'123',smsMessage:'Oi'}, 'SMSTO:123:Oi'],
  email: [{emailTo:'a@example.org'}, 'mailto:a@example.org'],
  vcard: [{vcardName:'Ana'}, 'FN:Ana'],
  event: [{eventTitle:'Teste',eventStart:'2026-12-22T10:00'}, 'DTSTART:20261222T100000'],
  pix: [{pixKey:'a@example.org',pixAmount:'1,25'}, '54041.25']
}
for (const [type,[data,expected]] of Object.entries(cases)) {
  test(type + ' vazio', () => assert.equal(make(type,{}), ''))
  test(type, async () => {
    const value = make(type,data)
    assert.ok(value.includes(expected),value)
    if (type === 'pix') assert.equal(value.slice(-4),crc16Ccitt(value.slice(0,-4)))
    assert.ok((await QR.toBuffer(value)).length > 100)
    assert.ok((await QR.toString(value,{type:'svg'})).includes('<svg'))
  })
}
test('aberta',()=>assert.equal(make('wifi',{wifiSsid:'Cafe',wifiSecurity:'nopass',wifiPassword:'old'}),'WIFI:T:nopass;S:Cafe;;'))
test('sem senha',()=>assert.equal(make('wifi',{wifiSsid:'Cafe'}),''))
test('SSID longo',()=>assert.equal(make('wifi',{wifiSsid:'á'.repeat(17),wifiSecurity:'nopass'}),''))
test('vírgula',()=>assert.ok(make('geo',{geoLat:'-23,5',geoLon:'0'}).endsWith('-23.5%2C0')))
test('limites',()=>{
  for(const geoLat of ['91','-91','abc1','']) assert.equal(make('geo',{geoLat,geoLon:'0'}),'')
  assert.equal(make('geo',{geoLat:'0',geoLon:'181'}),'')
})
test('evento invertido',()=>assert.equal(make('event',{...cases.event[0],eventEnd:'2026-12-21T10:00'}),''))
