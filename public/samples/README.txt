NotiFlow sample dataset: notiflow-sample-aggregates.csv

What it is
A small sample of NotiFlow market figures, so you can test a data deal before buying. Aggregates only:
indices and shares, no message counts, no data about any person.

Columns
channel  mobile and web push, or email
market   the market's name, as in the app
metric   weekly_index   each week against the market's usual week (100 = usual)
         offer_share    share of pushes naming a price, % off or code
         emoji_share    share of pushes with an emoji
         hour_share     share of pushes sent in that hour (Irish time)
         daypart_share  share of emails landing in that part of the day
period   the week, hour or look-back the value covers
value    the figure (shares as 0 to 1)
unit     what the value means

Read every figure as directional: brands segment and personalise what they send. How the data is built:
https://notiflow.empushy.com/methodology

Licence
This file is NotiFlow Data. Use is covered by the NotiFlow data licence:
https://notiflow.empushy.com/terms/data
Credit "Source: NotiFlow". Research use: cite the methodology page version you used.

Questions: hello@empushy.com
