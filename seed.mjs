const guide = 'https://www.vietnamtourism.com/en/temples-and-pagodas-in-vietnam-the-guide-to-understanding';
const vinpearl = 'https://vinpearl.com/en/vietnam-travel-a-list-of-things-to-know-before-traveling';
const data = [
 ['thien-mu','Chùa Thiên Mụ','Huế','Đồi Hà Khê, đường Nguyễn Phúc Nguyên','Chùa Linh Mụ',16.453,107.545,'Ngôi chùa bên bờ sông Hương, nổi bật với tháp Phước Duyên bảy tầng.', '1601','Khoảng 07:00–17:30 hằng ngày','https://www.vietnamtourism.com/en/thien-mu-pagoda-the-complete-guide-to-hue-s-riverside-landmark'],
 ['tran-quoc','Chùa Trấn Quốc','Hà Nội','Đường Thanh Niên, ven Hồ Tây','',21.048,105.836,'Ngôi chùa trên một đảo nhỏ ở Hồ Tây, có bảo tháp và cây bồ đề trong khuôn viên.','','','https://www.vietnamtourism.com/en/buddhism-and-pagodas-in-vietnam-a-traveler-s-guide-to-temples-and-rituals'],
 ['linh-ung-son-tra','Chùa Linh Ứng','Đà Nẵng','Bán đảo Sơn Trà','Linh Ứng Bãi Bụt',16.100,108.278,'Ngôi chùa hướng ra biển, nổi bật với tượng Quan Âm trên bán đảo Sơn Trà.'],
 ['bai-dinh','Chùa Bái Đính','Ninh Bình','Khu vực Gia Sinh','',20.276,105.861,'Quần thể chùa gồm khu chùa cổ trên núi và khu chùa mới.'],
 ['vinh-nghiem','Chùa Vĩnh Nghiêm','TP. Hồ Chí Minh','Đường Nam Kỳ Khởi Nghĩa','',10.790,106.683,'Một cơ sở Phật giáo nằm trên đường Nam Kỳ Khởi Nghĩa.'],
 ['linh-phuoc','Chùa Linh Phước','Lâm Đồng','Trại Mát, Đà Lạt','Chùa Ve Chai',11.946,108.500,'Công trình được biết đến với các họa tiết ghép từ mảnh gốm và sành.'],
 ['bich-dong','Chùa Bích Động','Ninh Bình','Khu Tam Cốc – Bích Động','',20.217,105.917,'Các công trình của chùa tựa vào núi đá và hang động.'],
 ['tu-hieu','Chùa Từ Hiếu','Huế','Khu vực Dương Xuân','',16.443,107.565,'Tổ đình gắn với thiền sư Thích Nhất Hạnh.'],
 ['giac-lam','Chùa Giác Lâm','TP. Hồ Chí Minh','Đường Lạc Long Quân','',10.778,106.648,'Một trong những ngôi chùa lâu đời ở TP. Hồ Chí Minh.','1744'],
 ['buu-long','Chùa Bửu Long','TP. Hồ Chí Minh','Đường Nguyễn Xiển','Thiền viện Bửu Long',10.868,106.819,'Nổi bật với bảo tháp Gotama Cetiya.'],
 ['long-son','Chùa Long Sơn','Khánh Hòa','Đường 23 Tháng 10, Nha Trang','Chùa Phật Trắng',12.251,109.181,'Ngôi chùa dưới chân đồi, nổi bật với tượng Phật trắng.', '', '', vinpearl],
 ['huong','Chùa Hương','Hà Nội','Khu vực Hương Sơn','Hương Tích',20.617,105.743,'Quần thể chùa và hang động trên tuyến hành hương qua suối Yến.', '', '', vinpearl],
 ['thay','Chùa Thầy','Hà Nội','Khu vực Sài Sơn','Thiên Phúc Tự',null,null,'Ngôi chùa ở Sài Sơn.', '', '', vinpearl],
 ['bao-quoc','Chùa Báo Quốc','Huế','Huế','',null,null,'Một địa điểm gắn với việc học và tu tập Phật giáo tại Huế.'],
 ['tam-chuc','Chùa Tam Chúc','Ninh Bình','Khu du lịch Tam Chúc','',20.577,105.826,'Quần thể chùa ven hồ, bao quanh bởi núi đá.'],
 ['truc-lam-da-lat','Thiền viện Trúc Lâm','Lâm Đồng','Khu vực hồ Tuyền Lâm, Đà Lạt','',11.903,108.436,'Thiền viện nằm gần hồ Tuyền Lâm.','1994'],
 ['phap-bao','Chùa Pháp Bảo','Đà Nẵng','Phố cổ Hội An','',null,null,'Ngôi chùa tại phố cổ Hội An.', '', '', vinpearl],
 ['minh-thanh','Chùa Minh Thành','Gia Lai','Pleiku','',null,null,'Ngôi chùa tại Pleiku.'],
 ['vinh-trang','Chùa Vĩnh Tràng','Đồng Tháp','Khu vực Mỹ Tho','',null,null,'Kiến trúc kết hợp ảnh hưởng Việt, Khmer và Pháp.'],
 ['van-son','Chùa Vạn Sơn','TP. Hồ Chí Minh','Côn Đảo','Chùa Núi Một',null,null,'Ngôi chùa trên Núi Một tại Côn Đảo.', '', '', vinpearl],
];
export const temples = data.map(([id,name,province,address,aliases,lat,lng,description,founded='',hours='',source=guide]) =>
  ({ id,name,province,address,aliases,lat,lng,description,founded,hours,source,abbot:'',area:'',features:'',verified:'' }));
const heritage = 'https://vietnam.travel/things-to-do/vietnam%E2%80%99s-9th-world-heritage-site-spotted/';
const anGiang = 'https://phuquoc.angiang.gov.vn/diem-den-an-giang';
const bacNinh = 'https://bacninh.gov.vn/documents/37632/116532335/3.%202026.05.25.PLkemtheo.pdf';
export const sourcedTemples = [
  {id:'but-thap',name:'Chùa Bút Tháp',province:'Bắc Ninh',address:'Tổ dân phố Bút Tháp, phường Trí Quả',aliases:'Ninh Phúc tự, Ninh Phúc thiền tự',description:'Ngôi chùa ven sông Đuống có kiến trúc tiêu biểu thời Lê Trung Hưng.',source:'https://dulichbacninh.gov.vn/kham-pha/di-tich-lich-su-van-hoa/diem-du-lich-di-tich-quoc-gia-dac-biet-chua-but-thap-1111.html'},
  {id:'vinh-nghiem-bac-ninh',name:'Chùa Vĩnh Nghiêm',province:'Bắc Ninh',address:'Phường Tân An, khu vực Trí Yên',description:'Chùa lưu giữ bộ mộc bản kinh Phật gắn với Thiền phái Trúc Lâm.',source:heritage},
  {id:'bo-da',name:'Chùa Bổ Đà',province:'Bắc Ninh',address:'Phường Vân Hà',description:'Di tích quốc gia đặc biệt tại phường Vân Hà.',source:bacNinh},
  {id:'chua-dau',name:'Chùa Dâu',province:'Bắc Ninh',address:'Phường Trí Quả',description:'Di tích quốc gia đặc biệt tại phường Trí Quả.',source:bacNinh},
  {id:'phat-tich',name:'Chùa Phật Tích',province:'Bắc Ninh',address:'Xã Phật Tích',description:'Di tích quốc gia đặc biệt tại xã Phật Tích.',source:bacNinh},
  {id:'hoa-yen',name:'Chùa Hoa Yên',province:'Quảng Ninh',address:'Khu di tích Yên Tử',description:'Một điểm trên tuyến hành hương Yên Tử gắn với Thiền phái Trúc Lâm.',source:heritage},
  {id:'lan-yen-tu',name:'Chùa Lân',province:'Quảng Ninh',address:'Khu di tích Yên Tử',description:'Ngôi chùa thuộc quần thể di tích Yên Tử.',source:heritage},
  {id:'con-son',name:'Chùa Côn Sơn',province:'Hải Phòng',address:'Khu di tích Côn Sơn – Kiếp Bạc',description:'Ngôi chùa trong quần thể di tích Côn Sơn – Kiếp Bạc, gắn với thiền sư Huyền Quang.',source:heritage},
  {id:'tay-an-nui-sam',name:'Chùa Tây An',province:'An Giang',address:'Chân núi Sam, khu vực Châu Đốc',description:'Ngôi chùa ở chân núi Sam có kiến trúc pha trộn ảnh hưởng Việt Nam và Ấn Độ.',founded:'1847',source:anGiang},
  {id:'lau-tinh-bien',name:'Chùa Lầu',province:'An Giang',address:'Khóm Xuân Phú, khu vực Tịnh Biên',aliases:'Phước Lâm Tự',description:'Công trình có nhiều tầng, nổi bật với màu sơn đỏ.',source:anGiang},
];
export const photos = [
 ['thien-mu','/thien-mu.jpg','Khuôn viên chùa Thiên Mụ','Gurval Le Bouter','https://commons.wikimedia.org/wiki/File:Ch%C3%B9a_Thi%C3%AAn_M%E1%BB%A5,_Hu%E1%BA%BF.jpg','https://creativecommons.org/licenses/by/2.0/'],
 ['tran-quoc','/tran-quoc.jpg','Chùa Trấn Quốc ở Hồ Tây','RB Photo','https://commons.wikimedia.org/wiki/File:Tran_Quoc_Pagoda,_Hanoi,_Vietnam.jpg','https://creativecommons.org/licenses/by/4.0/'],
 ['linh-ung-son-tra','/linh-ung.jpg','Chùa Linh Ứng tại Sơn Trà','Christophe95','https://commons.wikimedia.org/wiki/File:Linh_Ung_Pagoda_1.jpg','https://creativecommons.org/licenses/by-sa/4.0/']
].map(([temple,url,title,credit,source,license]) => ({temple,url,title,credit,source,license,cover:true}));

const hueTour = 'https://csdlsdl.hue.gov.vn/dulichso/chuathienmu.htm';
const memorial2026 = 'https://giacngo.vn/hue-le-tuong-niem-huy-nhat-dai-lao-hoa-thuong-thich-don-hau-tai-chua-thien-mu-post79518.html';
export const thienMuPostBodies={
  'thien-mu-kien-truc':[
    'Từ bến thuyền Thiên Mụ bên sông Hương, lối lên chùa bắt đầu bằng dãy bậc gạch và bốn trụ biểu. Nhìn từ phía bến, bạn có thể thấy tháp Phước Duyên trước khi bước vào sân chùa.',
    'Ở sân trước, hãy dành thời gian quan sát tháp Phước Duyên. Sau tháp là cổng Tam Quan, dẫn vào lối đi tới điện Đại Hùng. Nếu muốn xem Đại hồng chung, hãy chọn điểm dừng tương ứng trên bản tham quan 360° của Cổng du lịch Huế để nhận ra vị trí khi đi thực tế.',
    'Điện Đại Hùng là chính điện. Từ đây, bạn có thể đi tiếp về phía điện Quán Âm và khu tháp tổ nếu khu vực đang mở. Tuyến từ bến có bậc cấp. Nếu cần lối đi dễ tiếp cận hơn, hãy hỏi trước về lối vào phù hợp.',
  ].join('\n\n'),
  'thien-mu-di-huan':[
    'Bản tư liệu do Chùa Điều Ngự đăng lại ghi lời di huấn của Hòa thượng Thích Đôn Hậu vào ngày 19/2/1988, tức mùng Ba Tết Mậu Thìn. Theo lời dẫn của tư liệu, ngài tập hợp môn đồ và dặn ghi lại những lời căn dặn thành văn.',
    'Trong lời dặn gửi môn đồ, ngài nhấn mạnh việc giữ hòa hợp và trách nhiệm dìu dắt người đi sau trong tu học. Những đoạn tiếp theo nói về cách tổ chức tang lễ, với mong muốn nghi thức giản dị và trang nghiêm.',
    'Bản tóm lược này giúp nhận diện nội dung và bối cảnh của tư liệu. Có thể đọc phần “Lời di huấn” trong nguồn bên dưới để đối chiếu nguyên văn.',
  ].join('\n\n'),
};
export const thienMuProfile = {
  address:'Đường Nguyễn Phúc Nguyên, đồi Hà Khê, phường Kim Long, Huế',
  description:'Chùa Thiên Mụ, còn gọi là chùa Linh Mụ, nằm trên đồi Hà Khê bên bờ sông Hương. Chúa Nguyễn Hoàng cho dựng chùa năm 1601. Từ bến thuyền dưới chân đồi, các bậc gạch dẫn lên sân chùa và tháp Phước Duyên.',
  features:'Tháp Phước Duyên có bảy tầng và là điểm dễ nhận ra từ phía sông Hương. Từ sân tháp có thể đi qua cổng Tam Quan vào điện Đại Hùng, xem Đại hồng chung và tiếp tục đến khu tháp tổ.',
  area:'Khoảng 1,45 ha theo hồ sơ dự án bảo tồn',
  areaSource:'https://hue.gov.vn/Portals/0/Uploads/VBPL/Nam2026/Thang4/000.00.00.K57-17-NQ-HDND-2026-PL3.pdf',
  source:hueTour,
};
export const thienMuContent = {
  events:[
    {id:'thien-mu-vu-lan-2027',title:'Vu Lan 2027 (mốc tham khảo)',start:'2027-08-16',end:'',allDay:true,lunar:'Rằm tháng Bảy',venue:'Chùa Thiên Mụ',body:'Ngày hiển thị là mốc rằm tháng Bảy theo lịch âm. Hãy đối chiếu với thông báo của nhà chùa trước khi lên lịch tham dự.',source:'https://govietnam.travel/events/le-hoi-thien-mu/'},
    {id:'thien-mu-tuong-niem-2026',title:'Lễ tưởng niệm Hòa thượng Thích Đôn Hậu',start:'2026-05-07',end:'',allDay:true,lunar:'21 tháng Ba năm Bính Ngọ',venue:'Chính điện và bảo tháp, Chùa Thiên Mụ',body:'Môn đồ và Phật tử dâng hương tại bảo tháp. Lễ cúng ngọ tại chính điện bắt đầu lúc 9 giờ 30 theo ghi nhận của Báo Giác Ngộ.',source:memorial2026},
    {id:'thien-mu-tuong-niem-2025',title:'Lễ tưởng niệm Hòa thượng Thích Đôn Hậu năm 2025',start:'2025-04-18',end:'',allDay:true,lunar:'21 tháng Ba năm Ất Tỵ',venue:'Chùa Thiên Mụ',body:'Buổi lễ gồm dâng hương tưởng niệm tại bảo tháp và cử hành nghi thức tại chính điện.',source:'https://giacngo.vn/hue-le-tuong-niem-huy-nhat-dai-lao-hoa-thuong-thich-don-hau-tai-chua-thien-mu-post75507.html'},
  ],
  posts:[
    {id:'thien-mu-kien-truc',title:'Từ bến sông Hương đến điện Đại Hùng',category:'Hoạt động của chùa',speaker:'',date:'2026-11-23',body:'Từ bến thuyền Thiên Mụ, đi lên dãy bậc gạch để đến sân tháp Phước Duyên. Sau tháp là cổng Tam Quan dẫn vào khu chính điện. Có thể xem trước các điểm dừng bằng ảnh 360° của Cổng du lịch Huế.',source:hueTour},
    {id:'thien-mu-di-huan',title:'Tư liệu về lời di huấn của Hòa thượng Thích Đôn Hậu',category:'Phát biểu của trụ trì',speaker:'Hòa thượng Thích Đôn Hậu (cựu trụ trì)',date:'1988-02-19',body:'Tư liệu do chùa Điều Ngự đăng lại ghi nhận Hòa thượng tập hợp môn đồ vào đầu năm Mậu Thìn để căn dặn về việc tu học. Xem nguồn để đọc bản di huấn và bối cảnh được ghi lại.',source:'https://www.dieungu.org/p13319a29275/chuong-15-dung-thong-tam-muoi'},
  ],
  photos:[
    {id:'thien-mu-chinh-dien',title:'Chính điện Chùa Thiên Mụ',url:'/thien-mu-chinh-dien.jpg',credit:'Lưu Ly',source:'https://commons.wikimedia.org/wiki/File:Thi%C3%AAn_M%E1%BB%A5_Pagoda.jpg',license:'https://creativecommons.org/publicdomain/mark/1.0/',cover:false},
    {id:'thien-mu-thap',title:'Tháp Phước Duyên trong dịp lễ hội Huế',url:'/thien-mu-thap.jpg',credit:'AJ Oswald',source:'https://commons.wikimedia.org/wiki/File:Thien_Mu_Pagoda.jpg',license:'https://creativecommons.org/licenses/by-sa/2.0/',cover:false},
  ],
};
