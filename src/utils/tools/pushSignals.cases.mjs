// Regression set for the shared push signals (Push Decoder + Grade your push). Realistic retail pushes, made up
// for the tests (no real brand text). Expected values:
//   pers: personalised (name greeting, "welcome back", basket/"for you" wording)
//   disc: names a discount (% off/sale, money off, half price, buy one get one)
//   pct: headline % (null when none)    code: mentions a promo code    type: offer type label or "none"
//   events: seasonal events named (shared list)
export const CASES = [
  // Kieran's two cases (2026-12-08)
  { t: "Merry Christmas", b: "Hi Kieran, welcome back. Enjoy a 50% sale in store today.",
    pers: true, disc: true, pct: 50, code: false, type: "percentage", events: ["Christmas"] },
  { t: "Merry Christmas", b: "Hi Kieran, welcome back. Enjoy a 50% sale in store today. Use 'xmas'",
    pers: true, disc: true, pct: 50, code: true, type: "percentage", events: ["Christmas"] },
  // promo codes
  { t: "Last chance", b: "Use code XMAS for 20% off everything", pers: false, disc: true, pct: 20, code: true, type: "percentage" },
  { t: "Gift season", b: "Get 15% off sitewide, code: xmas", pers: false, disc: true, pct: 15, code: true, type: "percentage" },
  { t: "", b: 'Save 10% with code "XMAS10" this weekend', pers: false, disc: true, pct: 10, code: true, type: "percentage" },
  { t: "Treat yourself", b: "Enter promo code WINTER25 at checkout", pers: false, disc: false, pct: null, code: true, type: "none" },
  { t: "", b: "Use ‘GIFT’ at checkout for €10 off", pers: false, disc: true, pct: null, code: true, type: "flat" },
  { t: "Up to 50% off", b: "Use your voucher code at checkout", pers: true, disc: true, pct: 50, code: true, type: "percentage" },
  { t: "Spring is here", b: "Get 30% off with code spring", pers: false, disc: true, pct: 30, code: true, type: "percentage" },
  { t: "", b: "Use “BLACK25” before midnight", pers: false, disc: false, pct: null, code: true, type: "none" },
  // personalisation
  { t: "Hey Sarah!", b: "Your order has shipped.", pers: true, disc: false, pct: null, code: false, type: "none" },
  { t: "Emma, your basket misses you", b: "The items you saved are still there.", pers: true, disc: false, pct: null, code: false, type: "none" },
  { t: "Welcome back!", b: "Pick up where you left off.", pers: true, disc: false, pct: null, code: false, type: "none" },
  { t: "Hello Aoife", b: "Thanks for shopping with us.", pers: true, disc: false, pct: null, code: false, type: "none" },
  { t: "Picked for you", b: "New trainers we think you'll love", pers: true, disc: false, pct: null, code: false, type: "none" },
  { t: "Dear Tom", b: "A little thank you: 10% off your next order.", pers: true, disc: true, pct: 10, code: false, type: "percentage" },
  // discounts
  { t: "Hurry, sale ends tonight", b: "Up to 70% off selected lines.", pers: false, disc: true, pct: 70, code: false, type: "percentage" },
  { t: "Half price knitwear", b: "This weekend only.", pers: false, disc: true, pct: null, code: false, type: "percentage" },
  { t: "BOGOF on all snacks", b: "Stock up this weekend.", pers: false, disc: true, pct: null, code: false, type: "bogo" },
  { t: "", b: "Buy one get one free on candles", pers: false, disc: true, pct: null, code: false, type: "bogo" },
  { t: "Save €20", b: "When you spend €100 or more.", pers: false, disc: true, pct: null, code: false, type: "flat" },
  { t: "", b: "£5 off your first order", pers: false, disc: true, pct: null, code: false, type: "flat" },
  { t: "Black Friday", b: "40% discount on everything", pers: false, disc: true, pct: 40, code: false, type: "percentage", events: ["Black Friday"] },
  { t: "Extra 15% off sale items", b: "", pers: false, disc: true, pct: 15, code: false, type: "percentage" },
  { t: "Today, 25% sale on shoes", b: "", pers: false, disc: true, pct: 25, code: false, type: "percentage" },
  { t: "Save 20% today", b: "On all coats and jackets.", pers: false, disc: true, pct: 20, code: false, type: "percentage" },
  // negatives
  { t: "50 new arrivals", b: "Fresh styles just landed.", pers: false, disc: false, pct: null, code: false, type: "none" },
  { t: "Code of conduct update", b: "We've updated our community guidelines.", pers: false, disc: false, pct: null, code: false, type: "none" },
  { t: "Hi there", b: "New styles are in. Take a look.", pers: false, disc: false, pct: null, code: false, type: "none" },
  { t: "Dear Customer", b: "Our stores close early on Christmas Eve.", pers: false, disc: false, pct: null, code: false, type: "none", events: ["Christmas"] },
  { t: "100% cotton tees are back", b: "In six new colours.", pers: false, disc: false, pct: null, code: false, type: "none" },
  { t: "Only 10% of tickets left", b: "Grab yours before they go.", pers: false, disc: false, pct: null, code: false, type: "none" },
  { t: "Dress code: smart casual", b: "See you at the launch party.", pers: false, disc: false, pct: null, code: false, type: "none" },
  { t: "Your QR code is ready", b: "Show it at the till.", pers: false, disc: false, pct: null, code: false, type: "none" },
  { t: "Hi everyone", b: "Our new range is live.", pers: false, disc: false, pct: null, code: false, type: "none" },
  { t: "Breaking, news", b: "Stores reopen on Monday.", pers: false, disc: false, pct: null, code: false, type: "none" },
  { t: "Free delivery this weekend", b: "On every order.", pers: false, disc: false, pct: null, code: false, type: "free_shipping" },
  { t: "Use APPLE PAY at checkout", b: "Faster checkout.", pers: false, disc: false, pct: null, code: false, type: "none" },
  { t: "Rated 4.8 by 2,000 shoppers", b: "See why.", pers: false, disc: false, pct: null, code: false, type: "none" },
];
