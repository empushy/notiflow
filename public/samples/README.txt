NotiFlow sample dataset: notiflow-sample-aggregates.csv

What it is
A small sample of NotiFlow market and brand figures, so you can test a data deal before buying. Indices and
shares only: no message counts, no data about any person.

Columns
channel  mobile and web push, mobile push, or email
market   the market's name, as in the app
metric   Market rows (brand empty):
           weekly_index         each week against the market's usual week (100 = usual)
           offer_share          share of pushes naming a price, % off or code
           emoji_share          share of pushes with an emoji
           hour_share           share of pushes sent in that hour (Irish time)
           daypart_share        share of emails landing in that part of the day (all markets)
         Brand rows (brand filled in), push:
           daily_index          each day against the brand's own average day (100 = its average day)
           days_with_a_push     share of days in the look-back with at least one push
           busiest_hour         the hour the brand sends most, Irish time
           context_share, triggers_share, types_share
                                share of the brand's pushes with each campaign label
           tone_points          the brand's leading tones, in 5-point steps
         Brand rows, email:
           daypart_share        share of the brand's emails landing in that part of the day
           busiest_hour         the hour the brand's emails land most, UTC
           offer_share          share of the brand's emails stating a % off
           offer_depth          the most common offer depth, as a band
           subject_trait_share  share of subject lines with each trait
period   the date, week, hour or look-back the value covers
value    the figure (shares as 0 to 1)
unit     what the value means
brand    the brand's name on brand rows; empty on market rows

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
