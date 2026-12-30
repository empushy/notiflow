NotiFlow sample datasets

1. notiflow-sample-aggregates.csv   the last 8 weeks: market figures plus a few sample brands
2. notiflow-market-history.csv      every market's weekly index from October 2020 to now

Both are aggregates only: indices and shares, no message counts, no data about any person.

----------------------------------------------------------------------------------------------------
1. notiflow-sample-aggregates.csv

What it is
A small sample of NotiFlow market and brand figures, so you can test a data deal before buying.

Columns
channel  mobile and web push, mobile push, or email
market   the market's name, as in the app (one list everywhere: Shopping & beauty, Entertainment & video,
         News & weather, Books & comics, Games, Lifestyle & health, Travel & experiences, Finance, Sport, ...)
metric   market rows:
         weekly_index         each week against the market's usual week (100 = usual)
         offer_share          share of pushes naming a price, % off or code
         emoji_share          share of pushes with an emoji
         hour_share           share of pushes sent in that hour (Irish time)
         daypart_share        share of emails landing in that part of the day
         brand rows (the brand column is filled):
         daily_index          each day against the brand's own average day (100 = its usual day; 200 = twice
                              its usual day; 0 = no push that day)
         days_with_a_push     share of the 4 weeks' days with at least one push (1 = every day)
         busiest_hour         the hour of day (Irish time) with the most of the brand's pushes; for email
                              brands, the hour their emails land most (UTC)
         types_share, context_share, triggers_share
                              share of the brand's pushes of each campaign type, context or trigger
                              ("(at least)" in the unit: the figure is a floor)
         tone_points          the brand's tone mix in 5-point steps (about 1% of its pushes per point, rounded
                              to the nearest 5), e.g. Alert 15 = about 15% of its pushes read as an alert
         daypart_share        (email brands) share of the brand's marketing emails in that part of the day
         offer_share          (email brands) share of its emails naming a % off
         offer_depth          (email brands) the most common % off it names, as a band
         subject_trait_share  (email brands) share of its subject lines with that trait
period   the week, day, hour or look-back the value covers
value    the figure (shares as 0 to 1, indices around 100)
unit     what the value means
brand    the sample brand's name; empty on market rows

Example: RTÉ News, daily_index for 2026-12-17 = 222: it sent a little over twice its usual day's pushes.

----------------------------------------------------------------------------------------------------
2. notiflow-market-history.csv

What it is
Each market's weekly push index from October 2020, in three eras, each with its own baseline.

Columns
week_start    the Monday the week starts
market        the market key (all = All markets)
market_label  the market's name
era           archive (Oct 2020 to Oct 2024), panel_2025 (2025), live (Dec 2025 on)
index         the week against the era's usual week for that market (100 = usual); empty when withheld
status        ok, withheld (no figure that week) or break (an era starts here: compare within an era)
note          why a week is withheld, or where a series breaks

An index is never a count: compare shapes and seasons within an era, not levels across eras.

Read every figure as directional: brands segment and personalise what they send. How the data is built:
https://notiflow.empushy.com/methodology

Long history
Weekly market index from October 2020 to now, with archive and live eras labelled and gaps marked (indices only):
https://api.notiflow.empushy.com/web/explore/history.csv?market=all
Use a market key instead of "all" for one market (for example retail, news, games, lifestyle).

Licence
This file is NotiFlow Data. Use is covered by the NotiFlow data licence:
https://notiflow.empushy.com/terms/data
Credit "Source: NotiFlow". Research use: cite the methodology page version you used.

Questions: hello@empushy.com
