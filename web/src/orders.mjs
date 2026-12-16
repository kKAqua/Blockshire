// Offline QA-002 order book. The player retains listed goods until a fill.
// SEED prices are whole numbers in this preview. Cash movements use cents.
const samples = [
  ['egg', 5, 'Elowen', 6], ['milk', 9, 'Orion', 5], ['wheat', 3, 'Aster', 6],
  ['corn', 39, 'Yuki', 4], ['coconut', 15, 'Marina', 4], ['iceflower', 16, 'Kael', 3],
  ['chicken', 20, 'Elowen', 3], ['cow', 60, 'Orion', 3], ['sheep', 45, 'Marina', 3],
  ['pig', 40, 'Kael', 3], ['duck', 25, 'Luna', 3], ['bee', 35, 'Flint', 2],
  ['peacock', 50, 'Aster', 2], ['buffalo', 70, 'Yuki', 3], ['alpaca', 55, 'Zero', 2],
  ['yak', 80, 'Luna', 2], ['reindeer', 90, 'Fenrir', 2]
]
const day = 900
const periods = [1, 3, 7]
const maxPrice = 999999
const valid = n => Number.isSafeInteger(n) && n > 0
const cents = seed => Math.round(seed * 100)
const amount = n => (n / 100).toFixed(2)
const screens = new WeakMap()

function market({state, items, block}) {
  if (!state.market) {
    const orders = []
    for (const [key, price, seller, quantity] of samples) {
      if (!items.includes(key)) continue
      orders.push({id: orders.length + 1, key, price, seller, quantity, left: quantity, expiry: block + 7 * day})
    }
    state.market = {
      orders, fees: 0, proceeds: {}, buyer: {coins: 1000, bag: {}}
    }
  }
  const book = state.market
  if (!screens.has(book)) screens.set(book, {page: 'board'})
  return [book, screens.get(book)]
}

// Call on every external outflow, even when the seller still has enough units
// or immediately reacquires the same goods. Purchases do not invalidate orders.
export function invalidateListings(state, key) {
  for (const order of state.market?.orders ?? []) {
    if (order.seller === 'me' && order.key === key && order.left && !order.cancelled) order.moved = true
  }
}

function status(order, {block, qty}) {
  if (!order.left) return 'filled'
  if (order.cancelled) return 'cancelled'
  if (block >= order.expiry) return 'expired'
  if (order.moved || (order.seller === 'me' && qty(order.key) < order.left)) return 'moved'
  return order.left < order.quantity ? 'partial' : 'open'
}
const live = code => code === 'open' || code === 'partial'
const alreadyListed = (book, key, ctx) =>
  book.orders.some(o => o.seller === 'me' && o.key === key && live(status(o, ctx)))

function quote(price, units, sold = 0) {
  if (!valid(price) || price > maxPrice || !valid(units) || !valid(cents(price * (sold + units)))) return null
  const paid = cents(price * units)
  // Compute the delta from cumulative fees, as in Marketplace.quote.
  const fee = Math.floor(cents(price * (sold + units)) / 50) - Math.floor(cents(price * sold) / 50)
  return {paid, fee, net: paid - fee}
}

function field(ctx, key) {
  const raw = ctx.fields?.[key] ?? globalThis.document?.getElementById('order-' + key)?.value
  return /^\d+$/.test(String(raw)) ? Number(raw) : NaN
}

export function marketAction(ctx, cmd) {
  const {state, items, block, qty, itemName, L} = ctx
  const [book, screen] = market(ctx)
  const [action, arg] = cmd.split(':')
  const go = (page, data = {}, message) => {
    screens.set(book, {page, ...data})
    return {top: true, message}
  }
  const unavailable = () => go('board', {}, L('This listing is no longer open.', '这笔挂单已失效。'))
  const invalid = () => ({message: L('Check quantity, price and expiry.', '请检查数量、单价与有效期。')})
  if (['board', 'sell', 'mine'].includes(action)) return go(action)
  if (action === 'refresh') return {}
  if (action === 'choose') {
    if (!items.includes(arg) || !valid(qty(arg)) || alreadyListed(book, arg, ctx)) return unavailable()
    return go('sell', {key: arg})
  }
  if (action === 'post') {
    const key = screen.key
    const quantity = field(ctx, 'quantity'), price = field(ctx, 'price'), days = field(ctx, 'days')
    if (screen.page !== 'sell' || !items.includes(key) || alreadyListed(book, key, ctx)) return unavailable()
    if (!quote(price, quantity) || !periods.includes(days) || !valid(qty(key)) || quantity > qty(key)) return invalid()
    const id = book.orders.length + 1
    book.orders.push({id, key, price, seller: 'me', quantity, left: quantity, expiry: block + days * day})
    return go('mine', {}, L('Listing posted', '挂单已发布') + ' · #' + id)
  }

  const o = book.orders.find(order => order.id === Number(arg))
  if (!o || !items.includes(o.key) || !live(status(o, ctx))) return unavailable()
  const mine = o.seller === 'me'
  if (action === 'cancel' && mine) {
    o.cancelled = true
    return go('mine', {}, L('Listing cancelled.', '已撤单。'))
  }
  if (action === 'offer' || action === 'buy') {
    if (mine !== (action === 'offer')) return unavailable()
    return go(mine ? 'mine' : 'board', {id: o.id})
  }
  if (action !== 'fill' || screen.id !== o.id || (mine ? screen.page !== 'mine' : screen.page !== 'board')) return unavailable()
  const units = field(ctx, 'quantity')
  const deal = quote(o.price, units, o.quantity - o.left)
  if (!deal || units > o.left) return invalid()
  const buyer = mine ? book.buyer : state
  const funds = cents(buyer.coins)
  if (!Number.isSafeInteger(funds) || funds < deal.paid) return {message: L('Insufficient SEED.', 'SEED 余额不足。')}
  const balance = (buyer.bag[o.key] ?? 0) + units
  const earned = (mine ? cents(state.coins) : book.proceeds[o.seller] ?? 0) + deal.net
  if (!valid(balance) || !valid(earned) || !Number.isSafeInteger(book.fees + deal.fee)) return invalid()

  // A market fill is the one expected outflow, so the remainder stays open.
  if (mine) {
    state.bag[o.key] -= units
    state.coins = earned / 100
  } else book.proceeds[o.seller] = earned
  buyer.coins = (funds - deal.paid) / 100
  buyer.bag[o.key] = balance
  book.fees += deal.fee
  o.left -= units
  const text = mine ? L('Sold ', '售出 ') : L('Bought ', '购入 ')
  const delta = mine ? '+' + amount(deal.net) : '−' + amount(deal.paid)
  return go(mine ? 'mine' : 'board', {}, text + itemName(o.key) + ' ×' + units + ' · ' + delta + ' SEED')
}

const wrap = (cls, html) => '<div class="ob-' + cls + '">' + html + '</div>'
const text = s => '<p class="sub">' + s + '</p>'
function cashLine(name, key, n) {
  return '<div><span>' + name + '</span><strong><output data-sum="' + key + '">' + amount(n) + '</output> SEED</strong></div>'
}

function ticket(ctx, order, key) {
  const {item, itemName, L, button, qty, state, row} = ctx
  const selling = !order, mine = order?.seller === 'me'
  const max = selling ? qty(key) : order.left
  const price = selling ? samples.find(v => v[0] === key)?.[1] ?? 1 : order.price
  const funds = selling ? Number.MAX_SAFE_INTEGER : cents(mine ? state.market.buyer.coins : state.coins)
  const sold = selling ? 0 : order.quantity - order.left
  const {paid, fee, net} = quote(price, 1, sold)
  const back = selling ? 'sell' : mine ? 'mine' : 'board'
  const cap = selling ? L('In bag ', '持有 ') : L('Available ', '剩余 ')
  const summary = selling ? cap + max : cap + max + ' · ' + price + ' SEED ' + L('each', '/ 件')
  const numeric = (title, id, value, limit) =>
    '<label>' + title + '<input type="number" inputmode="numeric" min="1" max="' + limit + '" step="1" value="' + value + '" id="order-' + id + '"></label>'
  let fields = numeric(L('Quantity', '数量'), 'quantity', 1, max)
  if (selling) {
    fields += numeric(L('Unit price · SEED', '单价 · SEED'), 'price', price, maxPrice)
    fields += '<label>' + L('Game days', '有效游戏日') + '<select id="order-days">' +
      periods.map(n => '<option value="' + n + '">' + n + ' · ' + (n * day) + ' ' + L('blocks', '块') + '</option>').join('') +
      '</select></label>'
  }
  const primary = selling ? L('Post listing', '发布挂单') : mine ? L('Simulate sale', '模拟成交') : L('Confirm purchase', '确认购买')
  const message = selling ? L('Use whole numbers within your inventory.', '请输入整数，数量不能超过持有量。') : L('Check the quantity and buyer balance.', '请检查剩余数量与买家余额。')
  let out = row(item(key), itemName(key), summary, button('market:' + back, L('Back', '返回')))
  if (mine) out += text(L('Demo buyer · Rowan has ', '试玩买家 Rowan 持有 ') + amount(funds) + ' SEED')
  if (!selling && !mine) out += text(L('Seller · ', '卖家 · ') + order.seller + '　#' + order.id)
  if (!selling) out += text(L('Expires at block ', '到期区块 ') + '#' + order.expiry)
  out += '<div class="ob-ticket" data-price="' + price + '" data-funds="' + funds + '" data-sold="' + sold + '">'
  out += wrap('fields', fields)
  out += wrap('totals', cashLine(L('Buyer pays', '买家支付'), 'paid', paid) +
    cashLine(L('Seller fee · 2%', '卖家手续费 · 2%'), 'fee', fee) +
    cashLine(mine || selling ? L('You receive', '你将实收') : L('Seller receives', '卖家实收'), 'net', net))
  out += '<p class="ob-error" role="status"' + (paid <= funds ? ' hidden' : '') + '>' + message + '</p>'
  out += button(selling ? 'market:post' : 'market:fill:' + order.id, primary, true, paid > funds) + '</div>'
  if (selling) out += text(L('Goods stay in your bag. Spending or transferring the same item outside this listing voids it.', '挂单不锁仓。另行消耗或转出同款商品后，原单自动失效。'))
  return out
}

// Keep focus and the phone keyboard intact while updating the quote.
if (typeof document !== 'undefined') document.addEventListener('input', e => {
  const form = e.target.closest?.('.ob-ticket')
  if (!form) return
  const input = form.querySelector('#order-quantity')
  const price = form.querySelector('#order-price')?.value ?? form.dataset.price
  const units = Number(input.value)
  const deal = units <= Number(input.max) && /^\d+$/.test(input.value) && /^\d+$/.test(price)
    ? quote(Number(price), units, Number(form.dataset.sold)) : null
  const invalid = !deal || deal.paid > Number(form.dataset.funds)
  for (const el of form.querySelectorAll('[data-sum]')) el.textContent = deal ? amount(deal[el.dataset.sum]) : '—'
  form.querySelector('button').disabled = invalid
  form.querySelector('.ob-error').hidden = !invalid
})

function sellGrid(ctx, book) {
  const {L, items, itemName, item, qty} = ctx
  const available = items.filter(k => valid(qty(k)))
  if (!available.length) return text(L('Your bag is empty. Harvest crops to list them here.', '背包里暂无商品，收获后再来挂单吧。'))
  return '<h2>' + L('Choose from your bag', '从背包选择商品') + '</h2><div class="grid">' +
    available.map(k => {
      const listed = alreadyListed(book, k, ctx)
      return '<button class="tile" data-do="market:choose:' + k + '"' + (listed ? ' disabled' : '') + '>' +
        item(k) + '<strong>' + itemName(k) + '</strong><span class="count">×' + qty(k) + '</span>' +
        (listed ? '<small>' + L('Listed', '已挂单') + '</small>' : '') + '</button>'
    }).join('') + '</div>'
}

function mineList(ctx, book) {
  const {L, item, itemName, row, button} = ctx
  const labels = {
    open: L('Open', '出售中'), partial: L('Part filled', '部分成交'), cancelled: L('Cancelled', '已撤单'),
    filled: L('Filled', '已售罄'), expired: L('Expired', '已过期'), moved: L('Goods moved', '商品已转出')
  }
  const own = book.orders.filter(o => o.seller === 'me').reverse()
  const buys = book.orders.filter(o => o.seller !== 'me' && o.quantity > o.left)
  let out = own.map(o => {
    const code = status(o, ctx), sold = o.quantity - o.left
    const deal = quote(o.price, sold)
    const details = L('Sold ', '已售 ') + sold + '/' + o.quantity + ' · ' + o.price + ' SEED ' + L('each', '/ 件')
    let html = row(item(o.key), '#' + o.id + ' ' + itemName(o.key), details, '<strong class="ob-status">' + labels[code] + '</strong>')
    if (sold) html += text(L('Net ', '已实收 ') + amount(deal.net) + ' SEED · ' + L('Fee ', '手续费 ') + amount(deal.fee))
    if (live(code)) {
      html += wrap('buttons', '<small>' + L('Expires at ', '到期区块 ') + '#' + o.expiry + '</small>' +
        button('market:cancel:' + o.id, L('Cancel', '撤单')) +
        button('market:offer:' + o.id, L('Demo buyer', '模拟买家'), true))
    }
    return wrap('record', html)
  }).join('')
  if (!own.length) out += text(L('You have no listings yet.', '你还没有发布过挂单。')) + button('market:sell', L('List an item', '选择商品挂单'), true)
  if (buys.length) {
    out += '<h2>' + L('Purchases', '已买入') + '</h2>'
    for (const o of buys) out += row(item(o.key), itemName(o.key) + ' ×' + (o.quantity - o.left),
      o.seller + ' · #' + o.id, '−' + (o.quantity - o.left) * o.price + ' SEED')
  }
  return out
}

export function marketView(ctx) {
  const {item, itemName, row, button, L, block, items} = ctx
  const [book, screen] = market(ctx)
  const {page, id, key} = screen
  const active = book.orders.filter(o => items.includes(o.key) && live(status(o, ctx)))
  const own = active.filter(o => o.seller === 'me').length
  let out = wrap('tabs',
    button('market:board', L('Browse', '买入'), page === 'board') +
    button('market:sell', L('List item', '挂单'), page === 'sell') +
    button('market:mine', L('My orders', '我的') + (own ? ' · ' + own : ''), page === 'mine'))
  const order = active.find(o => o.id === id)
  if (id && !order) {
    out += text(L('This listing is no longer open.', '该挂单已失效。')) + button('market:' + page, L('Back', '返回'))
  } else if (key && (!items.includes(key) || !valid(ctx.qty(key)) || alreadyListed(book, key, ctx))) {
    out += sellGrid(ctx, book)
  } else if (order || key) {
    out += ticket(ctx, order, order?.key ?? key)
  } else if (page === 'sell') {
    out += sellGrid(ctx, book)
  } else {
    out += wrap('meta', '<span>' + L('Block ', '区块 ') + '#' + block + '</span>' + button('market:refresh', L('Refresh', '刷新')))
    if (page === 'mine') out += mineList(ctx, book)
    else {
      const others = active.filter(o => o.seller !== 'me')
      // Help a visitor find a requested item even in a long order book.
      if (ctx.wanted) others.sort((a,b)=>Number(ctx.wanted.has(b.key))-Number(ctx.wanted.has(a.key)))
      if (!others.length) out += text(L('No listings available.', '目前没有可买入的挂单。'))
      for (const o of others) {
        const details = o.seller + ' · ' + o.price + ' SEED ' + L('each', '/ 件')
        const label = cents(ctx.state.coins) < cents(o.price) ? L('Low funds', '余额不足') : L('Buy', '买入')
        out += row(item(o.key), itemName(o.key) + ' ×' + o.left, details,
          button('market:buy:' + o.id, label, true, cents(ctx.state.coins) < cents(o.price)))
      }
    }
  }
  return '<section class="order-book">' + out + text(L('Simulated trades in this tab. Seller fee 2%.', '仅限本标签页模拟交易，成交收取卖家 2% 手续费。')) + '</section>'
}
