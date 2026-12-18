| tier | URL | desktop MiB | phone MiB | image files | first playable ms desk/phone (no throttle) | first playable ms desk/phone (4g) | decoded MiB | worst delta: max / p99 / mean |
|---|---|---|---|---|---|---|---|---|
| png | default | 39.83 | 39.83 | 128 | 2590 / 1983 | 34064 / 33963 | 252.1 | 0 (reference) | fb 0 failed 0
| png | env=new | 40.46 | 40.46 | 221 | 2575 / 2208 | 34810 / 34895 | 254.7 | 0 (reference) | fb 0 failed 0
| webp90 | default | 13.08 | 13.08 | 128 | 3064 / 2396 | 11538 / 11495 | 252.1 | 97 / 40 / 4.9 | fb 0 failed 0
| webp90 | env=new | 13.44 | 13.44 | 221 | 2926 / 2110 | 12424 / 12163 | 254.7 | 97 / 40 / 4.9 | fb 0 failed 0
| webp80 | default | 10.79 | 10.79 | 128 | 2823 / 3059 | 9634 / 9573 | 252.1 | 97 / 42 / 6.2 | fb 0 failed 0
| webp80 | env=new | 11.13 | 11.13 | 221 | 3306 / 2561 | 10449 / 10409 | 254.7 | 97 / 42 / 6.2 | fb 0 failed 0
| webp70 | default | 9.81 | 9.81 | 128 | 2759 / 2321 | 8826 / 8717 | 252.1 | 103 / 45 / 7.2 | fb 0 failed 0
| webp70 | env=new | 10.14 | 10.14 | 221 | 2670 / 2008 | 10015 / 9761 | 254.7 | 103 / 45 / 7.2 | fb 0 failed 0
| sd90 | default | 6.15 | 6.15 | 128 | 3582 / 3378 | 5786 / 5704 | 252.1 | 146 / 85 / 13.3 | fb 0 failed 0
| sd90 | env=new | 6.48 | 6.48 | 221 | 3645 / 3430 | 6900 / 6627 | 254.7 | 146 / 85 / 13.3 | fb 0 failed 0
| sd80 | default | 5.2 | 5.2 | 128 | 3806 / 3034 | 5168 / 4956 | 252.1 | 149 / 83 / 14.5 | fb 0 failed 0
| sd80 | env=new | 5.51 | 5.51 | 221 | 3569 / 3222 | 6225 / 5893 | 254.7 | 149 / 83 / 14.5 | fb 0 failed 0
