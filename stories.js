// Made-up broken websites. The doctor only ever sees diary, changes and numbers.
// cause and culprit are the answer key, used for scoring and to decide whether an undo works.
export const CAUSES = {
  change: "a change the team made",
  too_many_visitors: "more visitors than the site could handle",
  outside_service: "another company's service had a problem",
  ran_out: "the site ran out of something, such as disk space or memory",
  expired: "something reached its end date, such as a certificate or key",
  nothing_broken: "the site is working normally",
};

const story = (id, title, question, cause, culprit, changes, numbers, diary) => ({
  id, title, question, cause, culprit,
  changes: changes.map((text, i) => ({ id: `C${i + 1}`, text })),
  // Each row: time, visitors per minute, % of requests that failed, average load time in ms
  numbers: numbers.map(([time, visitors, failed, ms]) => ({ time, visitors, failed, ms })),
  diary: diary.trim().split("\n").map((line) => line.trim()),
});

// Used while building and tuning the doctor.
export const practice = [
  story("p1", "Shoe shop: payments fail", "Why is my site broken?", "change", "C3",
    ["11:20 Changed the colour of the Buy button", "13:10 Fixed a spelling mistake on the home page", "14:03 Moved the database to a new address"],
    [["13:30", 40, 0, 210], ["14:00", 42, 0, 205], ["14:10", 41, 31, 900]],
    `14:00 OK    Home page opened
     14:02 OK    Payment worked, order 101
     14:03 INFO  New version went live
     14:05 ERROR Payment failed: could not reach the database
     14:06 ERROR Payment failed: could not reach the database
     14:07 OK    Home page opened
     14:08 ERROR Payment failed: could not reach the database`),
  story("p2", "Concert tickets: site is crawling", "The site is super slow, what happened?", "too_many_visitors", null,
    ["09:15 Updated the FAQ page"],
    [["17:30", 60, 0, 240], ["18:00", 1900, 12, 6100], ["18:10", 2400, 38, 11800]],
    `17:45 OK    Home page opened
     18:00 INFO  Tickets for the winter concert went on sale
     18:02 WARN  All 50 workers are busy, requests are waiting
     18:05 ERROR Request gave up after 10 seconds
     18:07 ERROR Request gave up after 10 seconds`),
  story("p3", "Book club: is it down?", "Is my site down? What's wrong with it?", "nothing_broken", null,
    ["10:00 Added a new book cover"],
    [["09:30", 12, 0, 180], ["10:30", 14, 0, 190], ["11:30", 13, 0, 185]],
    `10:01 INFO  New version went live
     10:20 OK    Home page opened
     10:45 OK    Someone logged in
     11:10 WARN  Someone typed the wrong password
     11:11 OK    Someone logged in
     11:25 OK    Review posted`),
  story("p4", "Photo site: uploads fail", "People can't upload photos. Why?", "ran_out", null,
    ["15:40 Changed the footer text"],
    [["15:00", 30, 0, 300], ["15:45", 31, 0, 310], ["16:15", 30, 22, 330]],
    `14:00 WARN  Disk is 96% full
     15:00 WARN  Disk is 98% full
     15:41 INFO  New version went live
     15:50 OK    Photo uploaded
     16:02 ERROR Could not save photo: no space left on disk
     16:09 ERROR Could not save photo: no space left on disk`),
  story("p5", "Gym site: sign-ups fail", "Nobody can sign up, help", "change", "C1",
    ["12:00 Made phone number required on the sign-up form's server check", "12:40 Made the logo bigger"],
    [["11:30", 25, 0, 200], ["12:20", 24, 9, 205], ["12:50", 26, 10, 200]],
    `11:50 OK    Sign-up worked
     12:01 INFO  New version went live
     12:06 ERROR Sign-up refused: phone number is missing
     12:22 ERROR Sign-up refused: phone number is missing
     12:41 INFO  New version went live
     12:48 ERROR Sign-up refused: phone number is missing`),
];

// Used only for the final score.
export const test = [
  story("t01", "Pizza shop: menu is blank", "Why is the menu page empty?", "change", "C2",
    ["10:05 Added a photo of the shop", "10:30 Renamed the price field from 'price' to 'cost' in the database"],
    [["10:00", 33, 0, 190], ["10:25", 35, 0, 195], ["10:40", 34, 45, 180]],
    `10:06 INFO  New version went live
     10:20 OK    Menu opened
     10:30 INFO  Database updated
     10:31 ERROR Menu failed: field 'price' does not exist
     10:35 ERROR Menu failed: field 'price' does not exist
     10:36 OK    Contact page opened`),
  story("t02", "News site: innocent latest change", "Comments stopped working, what did we do?", "change", "C1",
    ["08:30 Turned on a new spam filter for comments", "09:55 Changed the headline font", "10:15 Added a weather box"],
    [["08:00", 210, 0, 250], ["09:00", 220, 7, 255], ["10:30", 215, 7, 260]],
    `08:10 OK    Comment posted
     08:31 INFO  New version went live
     08:34 ERROR Comment blocked by spam filter: score 99
     09:10 ERROR Comment blocked by spam filter: score 99
     09:56 INFO  New version went live
     10:16 INFO  New version went live
     10:21 ERROR Comment blocked by spam filter: score 99`),
  story("t03", "Exam results: results day", "Students say the site won't load. Why?", "too_many_visitors", null,
    ["Yesterday 16:00 Added this year's results"],
    [["09:30", 80, 0, 220], ["10:00", 5200, 41, 9800], ["10:15", 6100, 57, 12400]],
    `09:40 OK    Home page opened
     10:00 INFO  Results are now public
     10:01 WARN  Request queue is full
     10:02 ERROR Request gave up after 10 seconds
     10:04 ERROR Request gave up after 10 seconds
     10:12 ERROR Request gave up after 10 seconds`),
  story("t04", "Flower shop: card payments fail", "Why can't customers pay?", "outside_service", null,
    ["09:00 Added roses to the shop"],
    [["12:00", 28, 0, 230], ["13:00", 29, 0, 235], ["13:30", 27, 18, 4100]],
    `09:01 INFO  New version went live
     12:40 OK    Payment worked, order 510
     13:12 ERROR Payment failed: PayFast (payment company) replied 503 service unavailable
     13:15 OK    Order saved
     13:19 ERROR Payment failed: PayFast (payment company) replied 503 service unavailable
     13:25 ERROR Payment failed: PayFast (payment company) replied 503 service unavailable`),
  story("t05", "Bakery: security warning", "Browsers show a scary warning on my site. Why?", "expired", null,
    ["Yesterday 18:00 Changed the opening hours"],
    [["23:30", 9, 0, 200], ["00:10", 8, 88, 40], ["08:00", 30, 91, 40]],
    `23:40 OK    Home page opened
     00:00 WARN  Security certificate for bakery.example ended at 00:00
     00:03 ERROR Secure connection refused: certificate has expired
     07:45 ERROR Secure connection refused: certificate has expired`),
  story("t06", "Travel blog: owner is worried", "I think something broke after today's update. What is it?", "nothing_broken", null,
    ["14:00 New design for the home page"],
    [["13:30", 45, 0, 260], ["14:30", 47, 0, 240], ["15:30", 44, 0, 245]],
    `14:01 INFO  New version went live
     14:05 OK    Home page opened
     14:22 OK    Post opened
     14:50 WARN  Page not found: /wp-login.php (page has never existed here)
     15:12 OK    Newsletter sign-up worked
     15:25 OK    Post opened`),
  story("t07", "Game site: crashes every hour", "The site keeps crashing, why?", "change", "C2",
    ["10:00 Changed the game of the week", "11:00 Started keeping every player's full history in memory", "13:30 Fixed a typo in the rules"],
    [["10:30", 90, 0, 210], ["12:30", 92, 3, 900], ["14:30", 91, 14, 2600]],
    `10:01 INFO  New version went live
     11:01 INFO  New version went live, memory use 30%
     11:40 WARN  Memory use 71%
     12:20 WARN  Memory use 97%
     12:24 ERROR Out of memory, site restarted
     13:31 INFO  New version went live
     13:50 ERROR Out of memory, site restarted`),
  story("t08", "Recipe site: search is broken", "Search gives an error, what's the cause?", "change", "C1",
    ["16:10 Upgraded the search library from version 4 to version 5", "16:25 Added a Christmas banner"],
    [["16:00", 55, 0, 220], ["16:20", 54, 16, 215], ["16:40", 56, 17, 220]],
    `16:05 OK    Search worked: 'pasta'
     16:11 INFO  New version went live
     16:13 ERROR Search failed: findAll is not a function
     16:19 ERROR Search failed: findAll is not a function
     16:26 INFO  New version went live
     16:33 ERROR Search failed: findAll is not a function
     16:35 OK    Recipe opened`),
  story("t09", "Clinic: no reminder emails", "Patients aren't getting reminder emails. Why?", "expired", null,
    ["08:20 Added a new doctor's profile"],
    [["08:00", 15, 0, 190], ["09:00", 16, 0, 195], ["10:00", 15, 6, 200]],
    `08:21 INFO  New version went live
     08:45 OK    Reminder email sent
     09:00 WARN  Email key was valid until 09:00 today
     09:05 ERROR Reminder email not sent: key is no longer valid
     09:35 ERROR Reminder email not sent: key is no longer valid
     09:40 OK    Appointment booked`),
  story("t10", "Job board: slow since morning", "Why has the site been so slow today?", "change", "C1",
    ["09:00 Removed an old index from the jobs table in the database", "11:30 Changed the About page"],
    [["08:30", 70, 0, 230], ["09:30", 72, 1, 4800], ["11:00", 69, 2, 5100], ["12:00", 71, 2, 5000]],
    `08:40 OK    Job search took 0.2 seconds
     09:00 INFO  Database updated
     09:04 WARN  Job search took 4.9 seconds, read all 800000 rows
     10:15 WARN  Job search took 5.2 seconds, read all 800000 rows
     11:31 INFO  New version went live
     11:50 WARN  Job search took 5.0 seconds, read all 800000 rows`),
  story("t11", "Music site: login with Google", "Login is failing for lots of people. What's going on?", "outside_service", null,
    ["19:50 Made the login button rounder"],
    [["19:30", 130, 0, 240], ["20:00", 128, 0, 245], ["20:30", 131, 21, 3900]],
    `19:51 INFO  New version went live
     19:58 OK    Login with Google worked
     20:10 OK    Login with Google worked
     20:17 ERROR Login with Google failed: Google did not answer
     20:19 OK    Login with email worked
     20:24 ERROR Login with Google failed: Google did not answer
     20:28 OK    Login with email worked`),
  story("t12", "Notes app: saving fails", "Notes won't save. Why?", "ran_out", null,
    ["13:00 Added dark mode"],
    [["12:30", 48, 0, 200], ["13:30", 50, 0, 205], ["14:30", 49, 34, 210]],
    `11:00 WARN  Database storage 95% used
     13:01 INFO  New version went live
     13:20 OK    Note saved
     13:40 WARN  Database storage 99% used
     14:08 ERROR Could not save note: storage limit reached
     14:20 OK    Note opened
     14:26 ERROR Could not save note: storage limit reached`),
  story("t13", "Toy shop: discount gone wrong", "Orders are failing at checkout. What caused it?", "change", "C2",
    ["10:00 Added 12 new toys", "12:00 Added a WINTER10 discount code", "12:05 Changed the shop's phone number"],
    [["11:30", 38, 0, 215], ["12:15", 39, 8, 220], ["12:45", 37, 9, 215]],
    `11:45 OK    Order placed without a code
     12:01 INFO  New version went live
     12:06 INFO  New version went live
     12:09 ERROR Checkout failed: discount WINTER10 made the total 'not a number'
     12:14 OK    Order placed without a code
     12:31 ERROR Checkout failed: discount WINTER10 made the total 'not a number'`),
  story("t14", "Charity: on the evening news", "Our donation page is timing out! Why?", "too_many_visitors", null,
    ["17:00 Updated the photo on the donation page", "19:40 Fixed a broken link in the footer"],
    [["19:30", 22, 0, 230], ["19:50", 24, 0, 235], ["20:05", 1700, 33, 9100]],
    `17:01 INFO  New version went live
     19:41 INFO  New version went live
     19:55 OK    Donation received
     20:01 INFO  Most visitors now arrive from tvnews.example
     20:03 WARN  All workers are busy, requests are waiting
     20:04 ERROR Donation page gave up after 10 seconds
     20:05 OK    Donation received`),
  story("t15", "School portal: one-off error", "I saw an error earlier. Is the site broken right now?", "nothing_broken", null,
    ["Yesterday 15:00 Added the term dates"],
    [["08:00", 60, 0, 220], ["09:00", 64, 0, 225], ["10:00", 62, 0, 220]],
    `08:15 OK    Timetable opened
     08:32 ERROR Upload refused: homework.zip is larger than the 10 MB limit
     08:35 OK    homework.pdf uploaded
     09:20 OK    Timetable opened
     09:48 OK    Message sent to teacher
     09:59 OK    Timetable opened`),
  story("t16", "Hotel: photos are missing", "All the room photos vanished. Why?", "change", "C2",
    ["14:00 Lowered the price of room 12", "14:20 Cleaned up old files in the images folder", "14:45 Added a map to the contact page"],
    [["13:50", 26, 0, 240], ["14:30", 27, 29, 200], ["14:55", 25, 30, 205]],
    `14:01 INFO  New version went live
     14:10 OK    room-12.jpg opened
     14:21 INFO  218 files deleted
     14:24 ERROR room-12.jpg not found
     14:33 ERROR room-07.jpg not found
     14:46 INFO  New version went live
     14:50 ERROR room-12.jpg not found`),
  story("t17", "Delivery app: map is blank", "The delivery map doesn't show. Whose fault is it?", "change", "C1",
    ["11:10 Tightened security rules: only load files from our own site", "11:50 Changed the delivery fee"],
    [["11:00", 77, 0, 250], ["11:30", 75, 13, 210], ["12:00", 78, 13, 215]],
    `11:02 OK    Map loaded from maps.example
     11:11 INFO  New version went live
     11:14 ERROR Map blocked: maps.example is not allowed by our security rules
     11:37 ERROR Map blocked: maps.example is not allowed by our security rules
     11:51 INFO  New version went live
     11:58 ERROR Map blocked: maps.example is not allowed by our security rules`),
  story("t18", "Weather site: stuck forecast", "The forecast hasn't updated for hours. Why?", "outside_service", null,
    ["06:30 Changed the forecast page's background", "07:10 Added a rain icon"],
    [["06:00", 100, 0, 210], ["08:00", 104, 0, 215], ["10:00", 99, 0, 210]],
    `06:31 INFO  New version went live
     07:00 OK    New forecast received from SkyData (weather company)
     07:11 INFO  New version went live
     08:00 OK    New forecast received from SkyData (weather company)
     09:00 ERROR No forecast received: SkyData (weather company) replied 500 internal error
     09:30 INFO  SkyData status page says: we are investigating an outage
     10:00 ERROR No forecast received: SkyData (weather company) replied 500 internal error`),
  story("t19", "Chat site: messages arrive twice", "Every message shows up twice. What did we break?", "change", "C2",
    ["15:00 Added three new emojis", "15:20 Resend a message if there is no reply within 1 second", "15:25 Changed the welcome text"],
    [["14:50", 85, 0, 1300], ["15:30", 86, 0, 1350], ["15:50", 84, 0, 1320]],
    `15:01 INFO  New version went live
     15:10 OK    Message 881 saved in 1.3 seconds
     15:21 INFO  New version went live
     15:23 WARN  Message 890 sent again after 1 second
     15:23 WARN  Message 890 saved twice
     15:26 INFO  New version went live
     15:41 WARN  Message 902 sent again after 1 second
     15:41 WARN  Message 902 saved twice`),
  story("t20", "Video site: videos stop playing", "Videos stopped playing this afternoon, why?", "ran_out", null,
    ["15:30 Changed the video player's colour", "15:55 Added a share button"],
    [["15:00", 110, 0, 260], ["15:45", 112, 0, 265], ["16:30", 109, 62, 120]],
    `13:00 WARN  90% of this month's video data used
     15:31 INFO  New version went live
     15:56 INFO  New version went live
     16:03 OK    Video played
     16:10 ERROR Video refused: this month's 500 GB of video data is used up
     16:22 ERROR Video refused: this month's 500 GB of video data is used up`),
];

export const stories = [...practice, ...test];
