// All data here is invented for the prototype. It is not Teletalk's catalogue, prices or customers.
const ICON={
home:'M4 11l8-7 8 7v9H4zM10 20v-6h4v6',gift:'M4 10h16v10H4zM3 6h18v4H3zM12 6v14M12 6c-5 0-5-4-2-4 2 0 2 4 2 4s0-4 2-4c3 0 3 4-2 4',grid:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',user:'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-5 4-7 8-7s8 2 8 7',
bell:'M6 16V10a6 6 0 0112 0v6l2 2H4zM10 21h4',search:'M11 18a7 7 0 100-14 7 7 0 000 14zM16 16l5 5',back:'M15 5l-7 7 7 7',go:'M9 5l7 7-7 7',data:'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
call:'M5 4h4l2 5-3 2c1 3 3 5 5 6l2-3 5 2v4c-9 1-17-7-15-16z',sms:'M4 5h16v11H9l-5 4z',plus:'M12 5v14M5 12h14',taka:'M8 4c3 0 3 2 3 5v7c0 5 6 4 6-1M6 10h9',swap:'M4 8h14l-4-4M20 16H6l4 4',sos:'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v6M12 16.5v.5',
clock:'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l4 2',bill:'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',tune:'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',pin:'M12 21c-5-6-7-8-7-11a7 7 0 0114 0c0 3-2 5-7 11zM12 12a2 2 0 100-4 2 2 0 000 4z',
tower:'M12 9v12M8 21l4-12 4 12M7 4a6 6 0 000 8M17 4a6 6 0 010 8',help:'M12 3a9 9 0 100 18 9 9 0 000-18zM9.5 9.5c0-4 5-3 5 0 0 2-2.5 2-2.5 4M12 17v.3',star:'M12 3l3 6 6 1-4.500 4.500 1 6.500-5.500-3-5.500 3 1-6.500L3 10l6-1z',heart:'M12 20C5 15 3 12 3 8.500 3 4 9 3 12 7.500 15 3 21 4 21 8.500c0 3.500-2 6.500-9 11.500z',
lock:'M6 11h12v9H6zM8 11V8a4 4 0 018 0v3',check:'M5 13l5 5L20 7',x:'M6 6l12 12M18 6L6 18',back2:'M4 9h11a5 5 0 010 10H8M4 9l4-4M4 9l4 4',down:'M12 4v11M7 11l5 5 5-5M5 20h14',cut:'M4 7l9 9M4 13l4 4M13 5l6 6M12 16l7-5M8 17l5-1',cash:'M3 7h18v11H3zM12 15a2.500 2.500 0 100-5 2.500 2.500 0 000 5z',
box:'M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9',doc:'M6 3h8l4 4v14H6zM9 12h6M9 16h6',plane:'M3 13l18-9-6 17-4-6zM11 15l10-11',sim:'M7 3h7l4 4v14H7zM10 12h5v5h-5z',chat:'M4 5h16v11H9l-5 4zM8 10h8',cap:'M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5'};
const DAY=864e5,now0=Date.now();
const PACKS=[
{id:'p1',cat:['best','internet'],gb:2,days:3,price:49},
{id:'p2',cat:['best','internet'],gb:10,days:7,price:149,badge:['Popular','জনপ্রিয়']},
{id:'p3',cat:['internet'],gb:25,days:30,price:399},
{id:'p4',cat:['internet'],gb:1,days:1,price:19},
{id:'p5',cat:['minutes'],min:100,days:7,price:69},
{id:'p6',cat:['best','minutes'],min:400,days:30,price:269},
{id:'p7',cat:['bundles','best'],gb:15,min:300,sms:100,days:30,price:449,badge:['Best value','সেরা মূল্য']},
{id:'p8',cat:['bundles'],gb:5,min:100,days:7,price:139},
{id:'p9',cat:['bundles'],gb:40,min:800,sms:200,days:30,price:799},
{id:'p10',cat:['cashback'],gb:20,days:30,price:349,cash:30,el:['prepaid','postpaid']},
{id:'p11',cat:['rate'],rate:0.99,days:15,price:39,el:['prepaid']},
{id:'p12',cat:['mine'],gb:6,min:60,days:7,price:99,deal:1,badge:['Limited time','সীমিত সময়'],el:['prepaid','postpaid']},
{id:'p13',cat:['special'],gb:12,min:120,days:30,price:229,seg:['Gen-Z package','জেন-জি প্যাকেজ'],el:['prepaid']}];
const CATS=[['best','Best deals','সেরা অফার','star'],['internet','Internet','ইন্টারনেট','data'],['minutes','Minutes','মিনিট','call'],['bundles','Bundles','বান্ডেল','box'],['mine','My offer','আমার অফার','gift'],['cashback','Cashback','ক্যাশব্যাক','cash'],['rate','Rate cutter','রেট কাটার','cut'],['special','Special packages','বিশেষ প্যাকেজ','heart']];
const freshAcc=()=>({
prepaid:{type:'prepaid',name:'Nusrat Jahan',nameBn:'নুসরাত জাহান',num:'01500000001',bal:186.4,exp:now0+42*DAY,loan:0,pkg:'g',since:2021,
 packs:[{gb:4.2,of:10,until:now0+4*DAY},{min:85,of:100,until:now0+4*DAY},{sms:60,of:100,until:now0+12*DAY}]},
postpaid:{type:'postpaid',name:'Tanvir Hasan',nameBn:'তানভীর হাসান',num:'01500000002',limit:2000,used:640,due:640,dueDate:now0+9*DAY,loan:0,pkg:'p',since:2018,
 packs:[{gb:18.6,of:25,until:now0+17*DAY},{min:240,of:400,until:now0+17*DAY}]},
corp:{type:'corp',name:'Farhana Akter',nameBn:'ফারহানা আক্তার',num:'01500000003',limit:1000,used:310,due:0,loan:0,pkg:'c',since:2020,
 packs:[{gb:7.5,of:15,until:now0+11*DAY,note:['Work apps and browsing only','শুধু অফিসের অ্যাপ ও ব্রাউজিং']},{min:310,of:500,until:now0+11*DAY}]}});
const PKG={g:['Gen-Z','জেন-জি',1.2],a:['Agami','আগামী',1.1],b:['Bornomala','বর্ণমালা',1.05],p:['Postpaid standard','পোস্টপেইড স্ট্যান্ডার্ড',1],c:['Corporate','কর্পোরেট',0.8]};
// id, group, en, bn, icon, screen, param, release, types allowed
const SVC=[
['flex','o','Teleplan','টেলিপ্ল্যান','tune','flex',0,1,'prepaid postpaid guest'],['net','o','Internet','ইন্টারনেট','data','offers','internet',1],['minp','o','Minutes','মিনিট','call','offers','minutes',1],['bun','o','Bundles','বান্ডেল','box','offers','bundles',1],['cb','o','Cashback','ক্যাশব্যাক','cash','offers','cashback',1,'prepaid postpaid guest'],['rc','o','Rate cutter','রেট কাটার','cut','offers','rate',1,'prepaid guest'],['mo','o','My offer','আমার অফার','gift','offers','mine',1,'prepaid postpaid'],['gp','o','Gift packs','উপহার প্যাক','gift','',0,2],
['re','r','Recharge','রিচার্জ','plus','recharge',0,1,'prepaid postpaid guest'],['bp','r','Pay bill','বিল পরিশোধ','taka','bill',0,1,'postpaid'],['tr','r','Balance transfer','ব্যালেন্স ট্রান্সফার','swap','transfer',0,1,'prepaid'],['eb','r','Emergency balance','জরুরি ব্যালেন্স','sos','loan',0,1,'prepaid'],['uh','r','Usage history','ব্যবহারের তথ্য','clock','history',0,1,'prepaid postpaid corp'],['ib','r','Itemized bill','বিস্তারিত বিল','bill','bills',0,1,'postpaid'],['tk','r','Check a payment','পেমেন্ট যাচাই','search','track',0,1,'guest'],['ap','r','Auto Pay','অটো পে','clock','',0,2],
['sl','h','Find a store','সেবা কেন্দ্র','pin','stores',0,1],['nc','h','Network complaint','নেটওয়ার্ক অভিযোগ','tower','complaint',0,1,'prepaid postpaid corp'],['fq','h','Help and FAQ','সাহায্য ও প্রশ্ন','help','faq',0,1],['fb','h','Feedback','মতামত','star','feedback',0,1,'prepaid postpaid corp'],['em','h','Emergency numbers','জরুরি নম্বর','sos','sosnums',0,1],['lc','h','Live chat','লাইভ চ্যাট','chat','',0,2],
['rp','l','Roaming','রোমিং','plane','',0,2],['ns','l','New SIM and eSIM','নতুন সিম ও ই-সিম','sim','',0,2],['tt','l','TeleTune','টেলিটিউন','bell','',0,2],['gv','l','Exam and job fees','পরীক্ষা ও চাকরির ফি','cap','',0,2]];
const GROUPS={o:['Offers and packs','অফার ও প্যাক'],r:['Recharge and balance','রিচার্জ ও ব্যালেন্স'],h:['Help and support','সাহায্য ও সেবা'],l:['Roaming, SIM and public services','রোমিং, সিম ও সরকারি সেবা']};
const STORES=[['Mirpur Customer Care','মিরপুর কাস্টমার কেয়ার','Mirpur, Dhaka','মিরপুর, ঢাকা','c',2.1],['Motijheel Customer Care','মতিঝিল কাস্টমার কেয়ার','Motijheel, Dhaka','মতিঝিল, ঢাকা','c',5.4],['Uttara Service Point','উত্তরা সার্ভিস পয়েন্ট','Uttara, Dhaka','উত্তরা, ঢাকা','p',8.9],['Agrabad Customer Care','আগ্রাবাদ কাস্টমার কেয়ার','Agrabad, Chattogram','আগ্রাবাদ, চট্টগ্রাম','c',214],['Zindabazar Service Point','জিন্দাবাজার সার্ভিস পয়েন্ট','Zindabazar, Sylhet','জিন্দাবাজার, সিলেট','p',198]];
const FAQ=[['How do I buy a pack?','কীভাবে প্যাক কিনব?','Open Offers, choose a pack, check the total and tap Pay now. You can pay from your balance, digitally or with both.','অফার খুলে প্যাক বেছে নিন, মোট টাকা দেখে “পেমেন্ট করুন” চাপুন। ব্যালেন্স, ডিজিটাল পেমেন্ট বা দুটো মিলিয়ে দিতে পারবেন।'],
['I paid but did not get my pack. What happens?','টাকা দিয়েছি কিন্তু প্যাক পাইনি। কী হবে?','We keep trying for up to 15 minutes. If the pack is confirmed as not delivered, your money goes back to the way you paid.','আমরা ১৫ মিনিট পর্যন্ত চেষ্টা করি। প্যাক চালু হয়নি নিশ্চিত হলে যেভাবে টাকা দিয়েছেন সেভাবেই ফেরত যাবে।'],
['Can I keep unused data?','অব্যবহৃত ডেটা কি থাকবে?','Yes, if you buy or renew the same pack before it ends.','হ্যাঁ, মেয়াদ শেষের আগে একই প্যাক আবার কিনলে বা নবায়ন করলে থাকবে।'],
['How do I reset my PIN?','পিন রিসেট করব কীভাবে?','Open Account, then PIN and security, and choose Forgot PIN. We send a code to your number.','অ্যাকাউন্ট থেকে “পিন ও নিরাপত্তা” খুলে “পিন ভুলে গেছি” চাপুন। আপনার নম্বরে একটি কোড যাবে।']];
const COV={welcome:'AUTH-01, AUTH-08',signin:'AUTH-02, AUTH-03',otp:'AUTH-04 to AUTH-07',home:'HOME-01 to HOME-10, HOME-12',offers:'OFR-01 to OFR-06, OFR-16, OFR-18',offer:'OFR-07 to OFR-09, OFR-11, OFR-17, BR-02, BR-08',gateway:'PAY-03, BR-03, NFR-14',result:'PAY-05, OFR-13, OFR-14, BR-01, BR-03 to BR-06, NFR-28',flex:'FLX-01 to FLX-05',recharge:'PAY-01, PAY-02',bill:'PAY-04',track:'PAY-09',services:'SVC-01, SVC-02',account:'ACC-01, ACC-05',balance:'BAL-01 to BAL-05',transfer:'BAL-08',loan:'BAL-07',pkg:'BAL-05',history:'HIS-01, HIS-02, HIS-04, HIS-09',usage:'HIS-01, HIS-06',purchases:'HIS-03',bills:'PAY-06, HIS-05, HIS-06',billdoc:'HIS-05',notifs:'SUP-01, SUP-02',whatsnew:'HOME-12',stores:'SUP-04',complaint:'SUP-05',ticket:'SUP-05',faq:'SUP-06',feedback:'SUP-06',sosnums:'SUP-09',profile:'ACC-02, ACC-03',interests:'ACC-04',privacy:'ACC-09, ACC-10, SUP-03',security:'AUTH-10, AUTH-12',del:'ACC-08',favs:'OFR-14',search:'HOME-01',shortcuts:'HOME-08'};
