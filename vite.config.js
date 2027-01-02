import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { consentHtmlPlugin } from './scripts/consent_html.mjs'

// https://vitejs.dev/config/
// This repo is PUBLIC and dist/ is served to every visitor. Never copy the build
// machine's process.env into the bundle (it used to: that shipped every env var of the
// build box, Vercel's build tokens included). App code reads public config through
// import.meta.env, which Vite limits to VITE_* names (envPrefix below). Libraries that
// look at process.env only get NODE_ENV. scripts/check_dist_secrets.mjs runs after every
// build and fails it if a non-public env name or a key-shaped string reaches dist/.
//
// PUBLIC_ENV pins every VITE_* name the app may read. Vite replaces a read of a name it does
// not know (an unset flag, say) with a lookup on an inlined object holding ALL VITE_* values,
// so without this pin an unrelated VITE_* var set in Vercel would ship in the bundle. With it,
// each read becomes a literal; check_dist_secrets fails the build if the object is inlined anyway.
// Add a name here before reading it in src/ (and only if its value is fine to publish).
export const PUBLIC_ENV = [
  'VITE_NOTIFLOW_API_URL',
  'VITE_AUTH0_DOMAIN',
  'VITE_AUTH0_CLIENT_ID',
  'VITE_AUTH0_AUDIENCE',
  'VITE_PUSH_SNAPSHOT_URL',
  'VITE_PARTNER_WIDGET_ID',
  'VITE_PII_STORAGE_LIVE',
  'VITE_FEATURE_TRACKER',
  'VITE_FEATURE_TRACKER_BILLING',
  'VITE_FEATURE_TRACKER_ALERTS',
  'VITE_FEATURE_TRACKER_DIGEST',
  'VITE_FEATURE_TRACKER_EXPORT',
  'VITE_FEATURE_MARKET_TRACKER',
  'VITE_FEATURE_COPY_CHECK',
  'VITE_FEATURE_WATCHLIST',
  'VITE_FEATURE_WATCHLIST_HIDE_SHORT_BASELINE',
  'VITE_FEATURE_METHODOLOGY',
  'VITE_FEATURE_PUSH_PAGES',
  'VITE_FEATURE_PUSH_ALERTS',
  'VITE_FEATURE_RUN9_BRIEF',
  'VITE_FEATURE_STATE_OF_PUSH',
  'VITE_FEATURE_GLANCE',
  'VITE_FEATURE_PARTNER_KIT',
  'VITE_FEATURE_DEMO',
  'VITE_FEATURE_DATA_CARD',
  'VITE_FEATURE_CAMPAIGN_INSIGHTS',
  'VITE_FEATURE_EMAIL_SENDERS',
  'VITE_FEATURE_EMAIL_INSIGHTS',
  'VITE_FEATURE_COVERAGE_CHECK',
  'VITE_FEATURE_SEARCH_COVERAGE',
  'VITE_FEATURE_COHORT',
  'VITE_FEATURE_CSV_EXPORT',
  'VITE_FEATURE_MESSAGE_EXPORT',
  'VITE_FEATURE_COMING_UP',
  'VITE_FEATURE_WEEKLY_BRIEF',
  'VITE_FEATURE_WATCHLIST_SALE7D',
  'VITE_FEATURE_EMAIL_PUBLIC_CHART',
  'VITE_FEATURE_MARKET_PICKERS',
  'VITE_FEATURE_SAMPLE_BRAND_PAGE',
  'VITE_FEATURE_COOKIE_CONSENT',
  'VITE_FEATURE_PRICING_CUSTOM_PLANS',
  'VITE_FEATURE_PRICING_BUY_CTAS',
  'VITE_FEATURE_SAMPLE_PAGES_V2',
  'VITE_FEATURE_MARKET_TEASERS',
  'VITE_FEATURE_MARKET_FALLBACK',
  'VITE_FEATURE_CUSTOM_DATA_KIT',
  'VITE_FEATURE_DATA_LICENCE',
  'VITE_FEATURE_ACADEMIC_PRICES',
  'VITE_FEATURE_COVERAGE_SEARCH',
  'VITE_FEATURE_SAMPLES_RUN3',
  'VITE_FEATURE_BRAND_PREVIEW',
  'VITE_FEATURE_SIGNED_OUT_PREVIEWS',
  'VITE_FEATURE_ARCHIVE_VIEW',
  'VITE_FEATURE_BULK_COVERAGE',
  'VITE_FEATURE_GUIDE',
  'VITE_FEATURE_ACADEMIC_FORM',
  'VITE_FEATURE_BRAND_API',
  'VITE_FEATURE_TRENDING',
  'VITE_FEATURE_MENTIONS',
  'VITE_FEATURE_MENTIONS_V3',
  'VITE_FEATURE_MENTIONS_R4',
  'VITE_FEATURE_API_PRICES',
  'VITE_FEATURE_EMAIL_ADDING',
  'VITE_FEATURE_RUN4_WEB',
  'VITE_FEATURE_EMAIL_LIVE',
  'VITE_FEATURE_RUN5_WEB',
  'VITE_FEATURE_RUN6_WEB',
  'VITE_FEATURE_TRENDING_WEEKS',
  'VITE_FEATURE_REDESIGN',
  'VITE_FEATURE_RUN7_WEB',
  'VITE_FEATURE_TONE_MODEL',
  'VITE_FEATURE_CHECKOUT',
  'VITE_FEATURE_STRONGYES_WEB',
  'VITE_FEATURE_AGENCY_UI',
  'VITE_FEATURE_WEBPUSH_CHANNEL',
  'VITE_FEATURE_GAPS_WEB',
  'VITE_FEATURE_LICENCE_V12',
  'VITE_FEATURE_RUN8_WEB',
  'VITE_FEATURE_DATA_CONTRACT',
  'VITE_FEATURE_TONE3',
  'VITE_FEATURE_RUN9_WEB',
  'VITE_FEATURE_R9_RIVALS',
  'VITE_FEATURE_TAGGER_API_LABELS',
  // Stripe Payment Link URLs, one per plan (public buy pages, not secrets). Empty = "Request an invoice".
  'VITE_CHECKOUT_URL_WATCHLIST',
  'VITE_CHECKOUT_URL_AGENCY',
  'VITE_CHECKOUT_URL_REPORT',
  'VITE_CHECKOUT_URL_CUSTOM',
  'VITE_CHECKOUT_URL_API_MARKET',
  'VITE_CHECKOUT_URL_API_BRANDS',
  'VITE_CHECKOUT_URL_DATA_FEED',
  'VITE_CHECKOUT_URL_ACADEMIC_RESEARCH',
  'VITE_CHECKOUT_URL_ACADEMIC_DATA_CUT',
  'VITE_CHECKOUT_URL_ACADEMIC_TEACHING',
  'VITE_CHECKOUT_URL_ACADEMIC_DEPARTMENT',
]

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const pinned = Object.fromEntries(
    PUBLIC_ENV.map((name) => [`import.meta.env.${name}`, env[name] === undefined ? 'undefined' : JSON.stringify(env[name])])
  )
  return {
    envPrefix: 'VITE_',
    define: {
      'process.env': JSON.stringify({ NODE_ENV: mode === 'production' ? 'production' : 'development' }),
      ...pinned,
    },
    // Cookie consent flag "1": drop the inline GA4 snippet from index.html (scripts/consent_html.mjs).
    plugins: [react(), consentHtmlPlugin(env.VITE_FEATURE_COOKIE_CONSENT)],
    build: {
      commonjsOptions: {
        transformMixedEsModules: true,
      },
    },
  }
})
