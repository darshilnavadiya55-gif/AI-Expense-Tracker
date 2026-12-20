const pay = document.querySelector('#pay')
const result = document.querySelector('output')
const currency = new Intl.NumberFormat('en-IN', {style:'currency',currency:'INR'})
function calculate() {
  if (!pay.value || !pay.validity.valid) {
    result.textContent = 'Enter ₹0 to ₹99,99,99,999 with up to two decimal places.'
    return
  }
  const total = Math.round(pay.valueAsNumber * 100)
  const needs = Math.round(total * .5)
  const wants = Math.round(total * .3)
  result.replaceChildren(...[needs,wants,total-needs-wants].map((amount,i)=>{
    const row = document.createElement('div')
    const value = document.createElement('strong')
    value.textContent = currency.format(amount/100)
    row.append(['Needs · 50%', 'Wants · 30%', 'Savings · 20%'][i], value)
    return row
  }))
}
pay.addEventListener('input', calculate)
calculate()
