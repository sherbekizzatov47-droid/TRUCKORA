export function calculateRevenue({ daily, average, commission, expenses, days = 30 }) {
  const gross = daily * average * days
  const fee = gross * commission / 100
  return { gross, fee, net: fee - expenses }
}
