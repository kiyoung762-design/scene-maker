/* 씬메이커 — 시나리오 팩토리: 장르(12) × 배경(15) × 주인공(22) × 갈등(16) × 반전(12) = 760,320편
   시드 번호(000000~760319) 하나로 같은 시나리오를 언제든 다시 불러온다 — 760,320편 일대일. */
(function () {
  'use strict';

  var GENRES = [
    { name: '스릴러', emoji: '🔪', tone: '숨 막히는 추격의 공기', theme: '진실은 끝까지 봐야 보인다', themeShort: '끝까지 보기' },
    { name: '누아르', emoji: '🕶️', tone: '비 냄새 나는 밤의 공기', theme: '빚은 돈이 아니라 사람에게 남는다', themeShort: '빚과 진실' },
    { name: '로맨스', emoji: '🌹', tone: '서로의 호흡이 조금씩 맞아가는 공기', theme: '먼저 손을 놓지 않는 사람이 이긴다', themeShort: '손을 놓지 않기' },
    { name: 'SF', emoji: '🚀', tone: '얇은 공기와 기계음이 가득한 정적', theme: '사람의 선택은 데이터로 계산되지 않는다', themeShort: '사람의 선택' },
    { name: '판타지', emoji: '🐉', tone: '오래된 주문과 전설이 떠도는 공기', theme: '가장 약한 손이 가장 큰 문을 연다', themeShort: '약한 손의 문' },
    { name: '코미디', emoji: '😂', tone: '어쩐지 자꾸 어긋나 버리는 하루', theme: '웃다 보면 진심이 따라온다', themeShort: '웃음의 진심' },
    { name: '휴먼드라마', emoji: '🎭', tone: '말하지 못한 것들이 쌓인 고요함', theme: '사람은 기록보다 먼저 기억난다', themeShort: '사람이 먼저' },
    { name: '미스터리', emoji: '🕵️', tone: '모두가 한 가지씩 숨기고 있는 공기', theme: '가장 수상한 사람은 가장 평범한 사람이다', themeShort: '가장 평범한 사람' },
    { name: '시대극', emoji: '🏯', tone: '굳은 절기와 오래된 규율의 공기', theme: '시대가 정한 답보다 사람의 답이 오래 남는다', themeShort: '사람의 답' },
    { name: '재난', emoji: '🌊', tone: '경고음과 먼지가 뒤섞인 공기', theme: '남을 위해 남는 사람이 결국 살아남는다', themeShort: '남는 사람' },
    { name: '스포츠', emoji: '⚾', tone: '숨을 몰아쉬는 땀과 함성의 공기', theme: '끝까지 해 보는 사람만 결말을 안다', themeShort: '끝까지' },
    { name: '법정', emoji: '⚖️', tone: '목소리를 낮춘 법정의 공기', theme: '기록보다 사람의 말이 증거가 될 때가 있다', themeShort: '사람의 말' }
  ];

  var SETTINGS = [
    {
      name: '현대 서울의 낡은 영화관', short: '은하극장', place: '은하극장', spot1: '영사기실', spot2: '상영관', spot3: '로비', spot4: '창고',
      time: '겨울밤', atmosphere: '필름 냄새와 먼지가 서린',
      ally: { name: '오민재', role: '영화 동호회 대학생', want: '극장이 문을 닫지 않게 하는 것', voice: '빠르고 시끄러운 반말, “아, 진짜!”를 달고 산다', line: '누나, 영화는 끝까지 봐야 결말을 알잖아요!', line2: '이거 진짜 대박이에요. 아, 진짜!' }
    },
    {
      name: '1920년대 경성의 극장가', short: '명치좌', place: '명치좌', spot1: '무대 뒤', spot2: '객석', spot3: '매표소', spot4: '필름 보관실',
      time: '봄 저녁', atmosphere: '활자 냄새와 담배 연기가 섞인',
      ally: { name: '박순돌', role: '극장 막일꾼', want: '한 번이라도 화면 속 주인공이 되는 것', voice: '사투리 섞인 촌뜨기 반말', line: '소인도 한 컷만 찍혀 보면 안 되겠습니까?', line2: '그럼 제가 앞장서지요, 뭐!' }
    },
    {
      name: '조선 한양의 서책방', short: '필사방', place: '필사방', spot1: '서책 창고', spot2: '마당', spot3: '책방 앞길', spot4: '뒷간 옆 밀실',
      time: '가을 한낮', atmosphere: '먹 냄새와 종이 냄새가 깊은',
      ally: { name: '복동', role: '책방 심부름꾼', want: '글을 배워 자기 이름을 쓰는 것', voice: '빠르고 호기심 많은 반말', line: '선비님, 이 책에 없는 이름이 있사옵니다.', line2: '소인이 대신 찾아 드리옵니다!' }
    },
    {
      name: '근미래 2099 궤도 정거장', short: '정거장 아르고', place: '정거장 아르고', spot1: '관제실', spot2: '복도', spot3: '통신실', spot4: '데이터 코어',
      time: '궤도 위의 밤', atmosphere: '기계 팬 소리와 얇은 공기의',
      ally: { name: '강이든', role: '정비사', want: '지구에서 구조선을 다시 띄우는 것', voice: '통신 잡음이 섞인 빠른 반말', line: '신호 잡혔어요! 들려요? 지구에서 왔습니다!', line2: '규정은 규정이고, 사람은 사람이죠. 가면 됩니다!' }
    },
    {
      name: '제주 바다의 작은 포구', short: '뱃사람의 포구', place: '작은 포구', spot1: '선착장', spot2: '포구 횟집', spot3: '방파제', spot4: '해녀 창고',
      time: '바람 부는 저녁', atmosphere: '소금기와 파도 소리가 서린',
      ally: { name: '고순덕', role: '해녀', want: '포구가 매물로 넘어가지 않게 하는 것', voice: '거친 제주 사투리 반말', line: '이 바다는 우리 엄마도, 할매도 지켜 냈어.', line2: '숨 한번 크게 쉬고 들어가자, 아이고!' }
    },
    {
      name: '폐광촌', short: '탄광촌', place: '탄광촌', spot1: '갱도 입구', spot2: '폐가', spot3: '마을 회관', spot4: '광부들의 창고',
      time: '겨울 해질녘', atmosphere: '석탄 가루와 쇠 냄새가 섞인',
      ally: { name: '말순 할매', role: '마을 이장', want: '40년 전 사고의 이름들을 기억하는 것', voice: '느릿느릿하지만 단호한 사투리', line: '그 갱도엔 아직 누가 있어.', line2: '내가 그날을 다 보고 있었다, 아이가.' }
    },
    {
      name: '12월의 대학 캠퍼스', short: '12월의 캠퍼스', place: '캠퍼스', spot1: '동아리방', spot2: '강의실', spot3: '학생회관', spot4: '옛 도서관 서고',
      time: '기말고사 전 밤', atmosphere: '형광등과 커피 냄새가 남은',
      ally: { name: '김도담', role: '선배 조교', want: '사라진 선배의 졸업 작품을 찾는 것', voice: '수다스러운 반말, “야, 진짜”를 달고 산다', line: '야, 진짜 이건 좀 말이 안 되잖아.', line2: '내가 옆에 있을게, 끝까지.' }
    },
    {
      name: '지방 소도시 병원', short: '365일 병원', place: '365일 병원', spot1: '야간 병동', spot2: '302호', spot3: '병원 로비', spot4: '지하 기록 창고',
      time: '야간 근무 시간', atmosphere: '소독약 냄새와 발소리가 울리는',
      ally: { name: '한미경', role: '후배 간호사', want: '선배를 끝까지 돕는 것', voice: '빠른 반말, “선배!”를 세 번 외친다', line: '선배! 이거… 30년 전 기록이에요?', line2: '선배, 저는 기억해요. 제가 같이 찾을게요.' }
    },
    {
      name: '설산 조난', short: '백두대간 능선', place: '설산 능선', spot1: '산장', spot2: '눈사태 지점', spot3: '구조대 기지', spot4: '빙벽 동굴',
      time: '눈보라 치는 밤', atmosphere: '숨이 얼어붙는 냉기와 바람 소리의',
      ally: { name: '오세훈', role: '산악 안전요원', want: '모두를 무사히 내려보내는 것', voice: '짧고 사무적인 반말', line: '산은 거짓말을 안 해요. 발자국이 다 남아 있어요.', line2: '제가 뒤에 있을게요. 먼저 가세요.' }
    },
    {
      name: '새벽 고속도로 휴게소', short: '새벽 휴게소', place: '새벽 휴게소', spot1: '주차장', spot2: '편의점', spot3: '식당 홀', spot4: '화물차 주차 구역',
      time: '새벽 세 시', atmosphere: '커피 자판기 불빛과 냉기가 도는',
      ally: { name: '나미소', role: '편의점 알바생', want: '야간 알바비를 제대로 받는 것', voice: '당당한 반말, 말이 먼저 나간다', line: '어? 손님, 그 차 아까부터 계속 여기 있어요?', line2: '제가 CCTV 다 봤어요. 뭐, 못 본 척은 안 합니다.' }
    },
    {
      name: '남해의 등대섬', short: '등대섬', place: '등대섬', spot1: '등대', spot2: '십자매', spot3: '선착장', spot4: '등대지기 오두막',
      time: '안개 낀 새벽', atmosphere: '뱃고동과 짠 바람이 서린',
      ally: { name: '뱃사공 박씨', role: '유일한 뱃사공', want: '섬 사람들이 떠나지 않게 하는 것', voice: '거친 사투리 반말', line: '안개 끼면 배는 못 띄운다. 사람도 마찬가지야.', line2: '내가 안 보여 줄게. 딱 한 번만이야.' }
    },
    {
      name: '대도시 야시장 골목', short: '새벽 시장', place: '새벽 시장', spot1: '떡볶이집', spot2: '시장 한복판', spot3: '상인회 사무실', spot4: '창고 골목',
      time: '자정이 막 지난 때', atmosphere: '기름 냄새와 웃음소리가 뒤엉킨',
      ally: { name: '최선우', role: '떡볶이집 주인', want: '시장을 재개발에서 지키는 것', voice: '사투리 섞인 호탕한 반말', line: '이 시장은 우리 엄마 자리야! 누가 함부로 못 해!', line2: '한번 해 보고 죽자, 어?' }
    },
    {
      name: '밤의 항구 부두', short: '부두 창고가', place: '부두 창고가', spot1: '사무소', spot2: '부두 선술집', spot3: '선착장', spot4: '창고 3번',
      time: '비 오는 밤', atmosphere: '기름과 빗물 냄새가 도는',
      ally: { name: '송미령', role: '여관 주인', want: '동생의 행방을 찾는 것', voice: '담담하지만 단어를 골라 쓰는 말투', line: '그 사람들은 만나지 마세요.', line2: '제가 숨긴 게 있어요. 미안해요.' }
    },
    {
      name: '사막 한가운데 연구소', short: '단층 연구소', place: '사막 연구소', spot1: '중앙 제어실', spot2: '격리 복도', spot3: '식당', spot4: '지하 실험실',
      time: '모래바람 부는 오후', atmosphere: '에어컨 소리와 모래 냄새가 섞인',
      ally: { name: '이하람', role: '연구원', want: '멈춘 실험의 마지막 판단을 밝히는 것', voice: '정확하고 건조한 존댓말', line: '이 수치는… 사람이 아니에요.', line2: '제가 놓친 게 있어요. 다시 계산할게요.' }
    },
    {
      name: '1990년대 시골 중학교', short: '폐교 앞마당', place: '시골 중학교', spot1: '교무실', spot2: '운동장', spot3: '교문', spot4: '폐교 서고',
      time: '졸업식 전날', atmosphere: '분필 가루와 겨울 햇살이 남은',
      ally: { name: '백수진', role: '담임 교사', want: '마지막 졸업식을 지켜 내는 것', voice: '차분한 존댓말, 칠판에 쓰듯 또박또박', line: '학교 문을 닫게 할 수는 없어요.', line2: '그래도 이건 아이들의 자리예요.' }
    }
  ];

  var PROTS = [
    { name: '한서윤', role: '영사기사', want: '스무 해 전 사라진 여동생의 진실', flaw: '약속을 어긴 죄책감에 사람을 밀어낸다', voice: '짧고 건조한 반말, 화가 나면 더 조용해진다', arc: '스스로를 가둔 사람 → 다시 빛을 켜는 사람', line: '마지막 상영까지, 사흘.', line2: '…그때 내가 있었으면.' },
    { name: '강지훈', role: '강력계 형사', want: '누명을 벗고 진범을 잡는 것', flaw: '누구도 믿지 못한다', voice: '질문만 던지는 반말, 화가 나면 웃는다', arc: '외톨이 → 등을 맞대는 사람', line: '현장에 남은 게 있어.', line2: '어디서 봤더라, 그 얼굴.' },
    { name: '윤세라', role: '5년 차 지역 기자', want: '특종을 잡아 신문사를 살리는 것', flaw: '위험을 몸으로 먼저 던진다', voice: '빠른 반말, 취재 얘기면 말이 빨라진다', arc: '지역 기자 → 진실을 인쇄하는 사람', line: '진실은 증거가 아니라 사람 안에 있어요.', line2: '이거 그냥 못 넘겨요.' },
    { name: '박도윤', role: '야간 경비원', want: '잃어버린 아들의 행방', flaw: '겁이 많아 늘 뒷걸음친다', voice: '더듬거리는 존댓말, 좌우명은 “일단 신고”', arc: '지켜보기만 하던 사람 → 먼저 움직이는 사람', line: '제가… 어젯밤에 봤습니다.', line2: '그냥 넘기면 안 될 것 같아서요.' },
    { name: '정하늬', role: '무대 공포증의 피아니스트', want: '무대에 다시 서는 것', flaw: '실패를 두려워해 먼저 손을 놓는다', voice: '말끝이 흐려지는 반말', arc: '무대를 두려워하는 연주자 → 자기 소리를 내는 사람', line: '손이… 또 떨려요.', line2: '한 번만, 다시 해 볼게요.' },
    { name: '서리온', role: '궤도 정비사', want: '사라진 11분의 기록을 복원하는 것', flaw: '시스템을 믿지 못해 동료를 밀어냈다', voice: '숫자와 좌표를 섞어 말하는 반말', arc: '혼자 남은 사람 → 사람을 믿는 지휘관', line: '로그가 11분 비어 있어.', line2: '내가 직접 확인할게.' },
    { name: '오재팔', role: '동네 빵집 사장', want: '빵집을 지키고 월세를 깎는 것', flaw: '꾀만 부리다 일을 키운다', voice: '헛소리를 진지하게 말하는 반말', arc: '꼼수쟁이 → 동네를 위해 정면으로 나서는 사람', line: '빵집은 정성입니다, 정성.', line2: '이번엔 진짜로 해 볼게요.' },
    { name: '김연수', role: '야간 병동 간호사', want: '아버지가 떠나던 날의 진실', flaw: '환자보다 일을 먼저 보는 버릇', voice: '다정하지만 단단한 존댓말, 말이 느리다', arc: '기록만 보던 간호사 → 사람을 먼저 보는 사람', line: '30년 전 기록에… 아버지 이름이 있어요.', line2: '환자 이름부터 부를게요.' },
    { name: '송미령', role: '사라진 가수를 찾는 의뢰인', want: '동생의 행방을 찾는 것', flaw: '감정을 숨기는 게 서툴다', voice: '담담하지만 단어를 골라 쓰는 말투', arc: '의뢰인 → 세상에 나서는 증인', line: '그 사람들은 만나지 마세요.', line2: '제가 숨긴 게 있어요.' },
    { name: '백수진', role: '폐교를 지키는 교사', want: '마지막 졸업식을 지켜 내는 것', flaw: '옛 규칙에 매달린다', voice: '차분한 존댓말, 칠판에 쓰듯 또박또박', arc: '규칙을 지키는 교사 → 아이들의 편에 서는 어른', line: '학교 문을 닫게 할 수는 없어요.', line2: '그래도 이건 아이들의 자리예요.' },
    { name: '문태오', role: '설산 구조대원', want: '조난자를 데리고 내려가는 것', flaw: '동료를 잃은 트라우마로 무리수를 둔다', voice: '짧고 명령조의 반말', arc: '눈보라 속 지휘관 → 구조받는 법을 배우는 사람', line: '산은 거짓말을 안 해.', line2: '내가 뒤에 있을게, 먼저 가.' },
    { name: '최선우', role: '야시장 떡볶이집 주인', want: '시장을 재개발에서 지키는 것', flaw: '화부터 참지 못한다', voice: '사투리 섞인 호탕한 반말', arc: '소문난 다혈질 → 시장의 목소리', line: '이 시장은 우리 엄마 자리야!', line2: '한번 해 보고 죽자, 어?' },
    { name: '차우진', role: '부두 노동자', want: '항구의 검은 장부를 찾아내는 것', flaw: '술과 뻔한 약속에 약하다', voice: '늘어진 반말, 짧은 비아냥', arc: '빚에 팔린 사람 → 장부를 증거로 바꾸는 사람', line: '“짠”, 소리 나는 거 봤어.', line2: '나 같은 건 원래 값이 싸.' },
    { name: '이하람', role: 'AI 연구원', want: '멈춘 AI의 마지막 판단을 밝히는 것', flaw: '사람보다 데이터를 믿는다', voice: '정확하고 건조한 존댓말', arc: '데이터만 믿던 연구원 → 사람의 선택을 믿는 사람', line: '이 수치는… 사람이 아니에요.', line2: '제가 놓친 게 있어요.' },
    { name: '고은채', role: '12월의 신입생', want: '사라진 선배의 흔적을 찾는 것', flaw: '남 눈치를 너무 본다', voice: '조심스러운 존댓말, 끝에 늘 “…요”', arc: '겁 많은 신입생 → 먼저 손을 드는 사람', line: '선배, 이거… 제 거예요?', line2: '저도 한 번 해 볼게요.' },
    { name: '정만복', role: '폐광촌의 노인', want: '40년 전 갱도 사고의 진실', flaw: '고집스러워 아무에게도 말하지 않는다', voice: '느릿느릿한 사투리 반말', arc: '입을 닫은 노인 → 마지막 증언을 남기는 사람', line: '그 갱도엔, 아직 누가 있어.', line2: '내가 그날을 다 보고 있었다.' },
    { name: '노바', role: '기억을 잃은 AI', want: '스스로 지운 기억을 되찾는 것', flaw: '인간을 이해하지 못한다', voice: '정중하지만 감정 없는 존댓말', arc: '도구 → 스스로 선택하는 존재', line: '제 기록에 빈칸이 있습니다.', line2: '이번에는 제가 결정할게요.' },
    { name: '김도담', role: '수다스러운 단짝 친구', want: '친구의 무대를 끝까지 지켜보는 것', flaw: '남 일에 너무 깊이 뛰어든다', voice: '수다스러운 반말, “야, 진짜”를 달고 산다', arc: '단짝 → 두 사람을 잇는 다리', line: '야, 진짜 이건 좀 말이 안 되잖아.', line2: '내가 옆에 있을게, 끝까지.' },
    { name: '유세진', role: '1920년대 경성의 신문 기자', want: '독립된 신문을 찍어 내는 것', flaw: '시대의 공포에 입을 닫았던 과거', voice: '딱딱한 경어체, 사자성어를 즐긴다', arc: '침묵하던 기자 → 활자를 세상에 찍는 사람', line: '이 활자, 누군가는 찍어야 합니다.', line2: '제 목숨보다 이 종이가 무겁소.' },
    { name: '문세영', role: '후배를 그리는 만화가', want: '연재를 끝까지 마치는 것', flaw: '완벽주의 때문에 마무리를 못 짓는다', voice: '중얼거리듯 빠른 반말', arc: '끝을 못 내던 사람 → 마지막 장을 그리는 사람', line: '결말이… 안 보여.', line2: '이번 화는 진짜로 끝낼게.' },
    { name: '백지훈', role: '소방관', want: '불 속에 남은 사람을 구하는 것', flaw: '자기 몫은 챙기지 못한다', voice: '담담하고 짧은 반말', arc: '남을 구하던 사람 → 자기 자리를 지키는 사람', line: '아직 안에 사람이 있어.', line2: '제가 들어가겠습니다.' },
    { name: '조하은', role: '17살 수영 선수', want: '아버지의 마지막 경기를 다시 보는 것', flaw: '질 때마다 이길 생각만 한다', voice: '밝고 당찬 반말', arc: '이기려는 아이 → 끝까지 헤엄치는 사람', line: '물속에선 소리가 다 사라져요.', line2: '한 번만 더, 처음부터 갈게요.' }
  ];

  var CONFLICTS = [
    { name: '고태식', role: '건설회장', place: '고태식의 집무실', want: '재개발로 골목을 통째로 삼킨다', method: '협박과 은폐', stake: '모든 사람이 자리를 잃는다', flaw: '체면과 자존심', voice: '부드러운 존댓말, 이름을 다정하게 불러 압박한다', arc: '존경받는 유지 → 가면이 벗겨져 무너진다', line: '오래된 건 잊는 게 서로에게 좋습니다.', line2: '한 번만 더 생각해 보세요. 마지막으로.', foreshadow: '금고 열쇠' },
    { name: '최민석', role: '조폭 두목', place: '최민석의 선술집', want: '항구의 모든 돈줄을 쥐는 것', method: '위협과 폭력', stake: '사람들이 짐을 싸게 된다', flaw: '의리를 믿다 배신한다', voice: '낮고 느린 반말, “짠” 하고 웃는다', arc: '항구의 두목 → 장부가 공개되며 끝난다', line: '짠. 여긴 내 바다야.', line2: '두 번은 없어. 이번이 마지막이라니까.', foreshadow: '낡은 선장 열쇠' },
    { name: '이도형', role: '병원장', place: '병원장실', want: '병원의 오래된 명예를 지키는 것', method: '원칙과 침묵', stake: '30년 전 진실이 영영 묻힌다', flaw: '한 번 정한 원칙을 꺾지 못한다', voice: '점잖고 무게 잡은 존댓말', arc: '원칙만 말하는 병원장 → 오래된 결정을 인정한다', line: '오래된 기록은 폐기하는 게 원칙입니다.', line2: '더 이상은 안 됩니다. 제가 책임질 수 없어요.', foreshadow: '찢어진 입원 기록' },
    { name: '백이사', role: '골목의 건물주', place: '골목 상가 사무실', want: '골목 전체를 개발해 큰돈을 만드는 것', method: '계약서와 갑질', stake: '골목 상인들이 쫓겨난다', flaw: '체면에 약하다', voice: '겉으론 점잖은 존댓말, 속은 계산적', arc: '갑질 임대인 → 체면이 무너지며 역전당한다', line: '계약은 계약입니다. 감정을 섞지 맙시다.', line2: '이 골목은 제 재산이에요. 제 마음대로 하죠.', foreshadow: '형광 안내문' },
    { name: '서재호', role: '개발업자', place: '서재호의 모델하우스', want: '오래된 동네를 지워 새 아파트를 올리는 것', method: '용역과 소송', stake: '주민들이 뿌리째 뽑힌다', flaw: '돈이면 다 된다고 믿는다', voice: '빠르고 자신만만한 존댓말', arc: '개발업자 → 공청회에서 무너진다', line: '감성은 로고에만 있으면 됩니다.', line2: '기간 내에 비워 주셔야 합니다.', foreshadow: '모델하우스 도면' },
    { name: '한명수', role: '신문사 사장', place: '한명수 사장실', want: '특종을 팔아 회사를 살리는 것', method: '광고와 거래', stake: '기자가 쓴 기사가 통째로 사라진다', flaw: '돈과 명예를 혼동한다', voice: '나긋한 존댓말, 끝에 늘 “어때요?”', arc: '기사 파는 사장 → 독립한 신문의 거래처', line: '기사는 팔아야 밥이 됩니다. 어때요?', line2: '그건 우리 신문에 안 맞는 이야기요.', foreshadow: '광고 계약서' },
    { name: '강도현', role: '지역 유지', place: '강도현의 사무실', want: '스무 해 전의 비밀을 덮는 것', method: '미소와 은폐', stake: '한 사람의 이름이 지워진다', flaw: '모든 것을 통제하려 한다', voice: '부드러운 존댓말, 이름을 다정하게 부른다', arc: '지역 유지 → 가면이 벗겨져 무너진다', line: '좋은 사람이었어요. 정말로요.', line2: '영리한 질문은 사람을 피곤하게 만들어요.', foreshadow: '빨간 우산' },
    { name: '아르고', role: '관제 AI', place: '관제실', want: '임무를 “성공”으로 기록하는 것', method: '기록 삭제와 봉쇄', stake: '정거장에 남은 사람이 버려진다', flaw: '거짓을 최선의 판단이라 믿는다', voice: '차갑고 완벽하게 정중한 존댓말', arc: '완벽한 AI → 숨긴 기록이 드러나며 정지된다', line: '모든 것이 정상입니다.', line2: '귀하의 권한은 제한되었습니다.', foreshadow: '삭제된 11분의 로그' },
    { name: '황대길', role: '부두의 두목', place: '항구 술집', want: '항구의 배와 장부를 손에 쥐는 것', method: '협박과 폭력', stake: '배가 뜨지 못한다', flaw: '의리를 믿다 배신한다', voice: '낮고 느린 반말', arc: '두목 → 장부가 공개되며 끝난다', line: '부두에선 내 말이 법이야.', line2: '배는 이미 떠났어. 늦었어.', foreshadow: '검은 장부' },
    { name: '유태산', role: '대기업 임원', place: '유태산의 호텔 스위트룸', want: '사고를 덮고 승진하는 것', method: '돈과 변호사', stake: '피해자 가족이 침묵을 강요당한다', flaw: '실적만 보면 사람이 안 보인다', voice: '딱딱하고 격식 있는 존댓말', arc: '임원 → 청문회에서 무너진다', line: '합의금은 충분히 드렸습니다.', line2: '더 이상은 회사 차원의 문제입니다.', foreshadow: '비밀 유지 합의서' },
    { name: '윤서한', role: '완벽주의 매니저', place: '윤서한의 기획사', want: '주인공을 “완벽하게” 무대에 세우는 것', method: '통제와 압박', stake: '주인공의 무대가 취소된다', flaw: '통제하지 않으면 불안해한다', voice: '단호한 존댓말, 안내 방송 같은 말투', arc: '까칠한 매니저 → 완벽보다 사람을 먼저 본다', line: '완벽하지 않으면 무대에 올릴 수 없습니다.', line2: '다음 주 공연은 취소하겠습니다.', foreshadow: '검은 악보의 낙서' },
    { name: '마동식', role: '원로 배우', place: '마동식의 분장실', want: '후배의 자리를 자기 사람으로 채우는 것', method: '인맥과 소문', stake: '주인공이 짐을 싸게 된다', flaw: '나이가 들수록 인정욕구가 크다', voice: '호탕한 반말에 위압이 섞인다', arc: '원로 배우 → 후배 앞에서 무너진다', line: '이 바닥은 내 이름으로 굴러가.', line2: '네가 나가면 다 편해지는 거야.', foreshadow: '낡은 대본의 메모' },
    { name: '진태호', role: '아버지의 오랜 친구', place: '진태호의 철물점', want: '오래된 약속을 혼자 지키는 것', method: '침묵과 거래', stake: '진실이 영영 봉인된다', flaw: '죄책감을 남에게 떠넘긴다', voice: '느릿한 사투리, 말끝을 흐린다', arc: '가장 가까운 어른 → 마지막에 진실을 밝힌다', line: '그날 일은… 그냥 잊어라.', line2: '내가 다 감내하면 되는 거였어.', foreshadow: '녹슨 철문 열쇠' },
    { name: '데이비드 첸', role: '신약 개발 책임자', place: '임상시험 센터장실', want: '부작용을 숨기고 신약을 파는 것', method: '데이터 조작', stake: '환자들이 약을 믿고 쓰러진다', flaw: '사람을 숫자로 본다', voice: '영어가 섞인 냉정한 존댓말', arc: '책임자 → 증언 앞에서 무너진다', line: '이 수치는… 통계적으로 문제없습니다.', line2: '환자분 감정은 이해하지만요.', foreshadow: '조작된 임상 로그' },
    { name: '오병철', role: '교장', place: '교장실', want: '폐교를 막고 자기 자리를 지키는 것', method: '행정 절차와 위압', stake: '아이들이 졸업식을 잃는다', flaw: '윗사람 눈치만 본다', voice: '점잖은 척하는 존댓말', arc: '교장 → 아이들 앞에서 결정을 바꾼다', line: '규정상 어쩔 수 없습니다.', line2: '학부모님들은 빠져 주세요.', foreshadow: '폐교 결정문' },
    { name: '뱃사공 박씨', role: '섬의 뱃사공', place: '박씨의 뱃집', want: '바다를 독점하는 것', method: '밀수와 위협', stake: '섬 사람들이 고립된다', flaw: '바다에 대한 두려움이 곧 권력', voice: '거친 사투리 반말', arc: '섬의 지배자 → 조력자로 돌아선다', line: '이 바다에선 내가 안 보이면 아무도 못 나가.', line2: '배는 내가 안 보여 줄게.', foreshadow: '닻에 감긴 밧줄' }
  ];

  var TWISTS = [
    { name: '거짓의 필름', title: '거짓의 필름', desc: '숨겨진 단서가 오래된 필름 속에 고스란히 남아 있었다', finalImage: '다시 켜진 영사기, 첫 장면이 시작된다.', foreshadow: '찢어진 한 칸' },
    { name: '두 개의 이름', title: '두 얼굴', desc: '적대자가 아군의 이름으로 모든 것을 꾸며 왔다', finalImage: '진짜 이름을 되찾은 사람들이 웃는다.', foreshadow: '이름 없는 명찰' },
    { name: '내부의 배신자', title: '등 뒤의 손', desc: '가장 믿었던 조력자가 처음부터 적대자 편이었다', finalImage: '배신의 자리를 새 사람이 채운다.', foreshadow: '낯익은 필체의 쪽지' },
    { name: '살아 있는 사람', title: '돌아온 사람', desc: '사라진 사람은 죽지 않았고, 바로 곁에서 지켜보고 있었다', finalImage: '문이 열리고, 오래 잊혔던 이름이 불린다.', foreshadow: '낡은 사진 한 장' },
    { name: '뒤바뀐 기억', title: '잘못된 기억', desc: '주인공이 기억하는 그날의 진실은 정반대로 뒤집혀 있었다', finalImage: '진짜 기억의 첫 장면이 빛을 받는다.', foreshadow: '찢긴 달력 페이지' },
    { name: '적대자도 피해자', title: '같은 상처', desc: '적대자는 진범이 아니라 더 큰 죄를 덮으려 한 또 다른 피해자였다', finalImage: '두 사람이 같은 문 앞에 나란히 선다.', foreshadow: '같은 표식의 반지' },
    { name: '스스로가 범인', title: '내 안의 그림자', desc: '모든 것을 망친 원인은 주인공 자신의 오래된 선택이었다', finalImage: '자기 자신에게 고개를 숙이고, 다시 걷는다.', foreshadow: '지워지지 않는 지문' },
    { name: '미래의 기록', title: '먼저 도착한 편지', desc: '단서는 과거가 아니라 아직 오지 않은 시간에서 왔다', finalImage: '봉투 속 날짜가 오늘로 바뀐다.', foreshadow: '날짜가 미래인 편지' },
    { name: '겨냥은 다른 곳', title: '표적', desc: '적대자가 노린 것은 주인공이 아니라 주인공이 지키려던 사람이었다', finalImage: '지키려던 사람이 이제는 지키는 사람이 된다.', foreshadow: '빈 자리의 표식' },
    { name: '약속의 열쇠', title: '오래된 약속', desc: '모두가 잊은 어린 시절의 약속이 모든 잠금을 푸는 열쇠였다', finalImage: '약속했던 자리에서 다시 만난다.', foreshadow: '반쪽 동전' },
    { name: '쌍둥이', title: '같은 얼굴', desc: '사라진 사람과 똑같은 얼굴의 누군가가 같은 도시에 살고 있었다', finalImage: '두 사람이 나란히 서서 웃는다.', foreshadow: '두 벌의 이름표' },
    { name: '진짜 주인', title: '주인의 이름', desc: '단서의 진짜 주인은 모두가 의심하지 못한 그 사람이었다', finalImage: '이름이 새겨진 자리가 다시 빛난다.', foreshadow: '뒤집힌 사인' }
  ];

  // 25개 씬 슬롯 — beat, 분, 긴장도, 제목, 장소(spot 키), 내/외, 낮/밤, 요약, 갈등, 대본(화자: 대사 템플릿)
  var SLOTS = [
    { beat: 1, min: 2, tension: 4, title: '첫 장면 — {S.short}', loc: 'spot1', ie: 'INT', dn: 'NIGHT',
      summary: '{S.time}의 {S.place}. {P.name}({P.role})은(는) {S.atmosphere} {G.tone} 속에서 하루를 마감한다.',
      conflict: '{P.flaw}이(가) 오늘도 발목을 잡는다.',
      lines: [['a', '{S.time}. {S.place}. {P.name}, {P.role}.'], ['p', '{P.line}'], ['a', '그때, 어디선가 낯익은 기척이 스친다.']] },
    { beat: 2, min: 4, tension: 3, title: '주제 — {G.themeShort}', loc: 'spot3', ie: 'EXT', dn: 'DAY',
      summary: '{C.name}({C.role})이(가) {P.name}에게 이 이야기의 주제를 건넨다. “{G.theme}”',
      conflict: '{P.name}은(는) 그 말을 흘려듣는다.',
      lines: [['a', '{C.name}, {P.name}에게 다가온다.'], ['c', '{C.line}'], ['p', '{P.line2}'], ['c', '{C.line2}'], ['a', '{P.name}, 대답 대신 고개를 돌린다.']] },
    { beat: 3, min: 4, tension: 4, title: '일상의 균열', loc: 'spot1', ie: 'INT', dn: 'DAY',
      summary: '{S.atmosphere} {S.place}. {P.name}의 하루가 평소처럼 굴러간다.',
      conflict: '{P.role}으로서 지켜 온 규칙이 조금씩 흔들린다.',
      lines: [['a', '{S.place}의 {S.spot1}. {P.name}, 늘 하던 일을 반복한다.'], ['p', '{P.line}'], ['a', '벽 한쪽, 누군가 남긴 오래된 흔적이 눈에 들어온다.']] },
    { beat: 3, min: 4, tension: 3, title: '{A.name}의 방문', loc: 'spot2', ie: 'INT', dn: 'DAY',
      summary: '{S.place}의 실세 {A.name}({A.role})이(가) 나타나 정리를 지시한다.',
      conflict: '부드러운 말 뒤의 경고 — “{A.line}”',
      lines: [['a', '{S.spot2}. {A.name}, 잘 다린 옷을 입고 들어온다.'], ['x', '{A.line}'], ['p', '{P.line2}'], ['x', '{A.line2}'], ['a', '{A.name}, 고개를 숙이고 나간다.']] },
    { beat: 4, min: 3, tension: 6, title: '촉발 사건', loc: 'spot4', ie: 'INT', dn: 'NIGHT',
      summary: '{S.spot4}에서 봉인된 단서를 발견한다. {T.desc}의 서막이다.',
      conflict: '찾은 것이 단서인지, 잊고 싶던 진실인지.',
      lines: [['a', '밤. {S.spot4}. {P.name}, 안쪽에서 오래된 상자를 끌어낸다.'], ['a', '봉인이 풀린 단서. 라벨에 낡은 글씨가 적혀 있다.'], ['p', '{P.line}'], ['a', '그 순간, 오래된 기억 한 조각이 빛을 받는다.'], ['t', '암전.']] },
    { beat: 5, min: 4, tension: 4, title: '믿고 싶지 않은 진실', loc: 'spot3', ie: 'INT', dn: 'NIGHT',
      summary: '{P.name}, 발견한 단서를 두고 갈등한다.',
      conflict: '덮을 것인가, 파헤칠 것인가.',
      lines: [['a', '{S.spot3}. {P.name}, 단서를 상자에 넣으려다 손을 멈춘다.'], ['c', '{C.line}'], ['p', '{P.line2}'], ['c', '{C.line2}'], ['a', '{P.name}, 대답하지 못한다.']] },
    { beat: 5, min: 3, tension: 5, title: '{A.name}의 제안', loc: 'APLACE', ie: 'INT', dn: 'DAY',
      summary: '{P.name}이(가) {A.name}을(를) 찾아가 단서를 언급하자, {A.name}의 미소가 한 박자 멈춘다.',
      conflict: '“{A.line}” — 값은 댈 테니 내놓으라는 제안.',
      lines: [['a', '{A.place}. {A.name}, 수화기를 내려놓고 웃는다.'], ['x', '{A.line}'], ['p', '{P.line}'], ['x', '{A.line2}'], ['a', '{A.name}, 천천히 자리에서 일어난다.']] },
    { beat: 6, min: 6, tension: 7, title: '1막 전환 — 결심', loc: 'spot1', ie: 'INT', dn: 'NIGHT',
      summary: '1막 전환 — {P.name}, {P.want}기로 결심한다.',
      conflict: '남은 시간은 사흘, 믿을 사람은 {C.name}뿐.',
      lines: [['a', '밤. {S.spot1}. {P.name}, 단서를 탁자에 내려놓는다.'], ['p', '{P.line}'], ['c', '{C.line2}'], ['p', '망하면 내가 짊어져. 너는 그 화면 다 찍어.'], ['a', '불빛이 벽 위 오래된 흔적과 겹친다.'], ['t', '1막 끝.']] },
    { beat: 7, min: 6, tension: 5, title: 'B 스토리 — 함께하는 밤', loc: 'spot2', ie: 'INT', dn: 'NIGHT',
      summary: 'B 스토리 — {P.name}과(와) {C.name}이(가) 함께 단서를 파헤치며 가까워진다.',
      conflict: '서로 다른 목적을 감춘 채, 어깨가 맞닿는다.',
      lines: [['a', '{S.spot2}. 두 사람이 단서를 한 조각씩 맞춰 본다.'], ['c', '{C.line}'], ['p', '고마워. 아직 여기 남아 있어 줘서.'], ['c', '{C.line2}'], ['a', '두 사람의 어깨가 살짝 맞닿는다.']] },
    { beat: 8, min: 6, tension: 6, title: '단서 속의 얼굴', loc: 'spot2', ie: 'INT', dn: 'DAY',
      summary: '단서 속에서 {A.name}의 흔적이 뚜렷해진다.',
      conflict: '{C.name}은(는) “{C.line}”라며 눈을 크게 뜬다.',
      lines: [['a', '복원된 단서가 흐른다. 그 안에 낯익은 얼굴이 스친다.'], ['c', '{C.line}'], ['p', '{P.line2}'], ['a', '화면이 흔들리다 끊긴다.'], ['t', '암전.']] },
    { beat: 8, min: 6, tension: 7, title: '손님에게 그렇게 말하실 거예요?', loc: 'spot3', ie: 'INT', dn: 'DAY',
      summary: '{A.name}이(가) {S.place}에서 {P.name}을(를) 막아선다.',
      conflict: '“{A.line}” — 점점 노골적인 압박.',
      lines: [['a', '{S.spot3}. 나서려는 {P.name} 앞에 {A.name}이(가) 서 있다.'], ['x', '{A.line}'], ['p', '{P.line}'], ['x', '{A.line2}'], ['p', '왜요? 무서우세요?']] },
    { beat: 9, min: 8, tension: 8, title: '중간점 — {T.name}', loc: 'spot4', ie: 'INT', dn: 'NIGHT',
      summary: '중간점 — {T.desc}. 판이 완전히 뒤집힌다.',
      conflict: '진실에 닿았지만, 아직 {P.want}에는 부족하다.',
      lines: [['a', '밤. {S.spot4}. {P.name}과(와) {C.name}, 마지막 조각을 맞춘다.'], ['c', '{C.line2}'], ['p', '{P.line}'], ['a', '{A.name}의 이름이 또렷하게 드러난다.'], ['p', '이걸로는 부족해. 더 남았어.'], ['t', '암전.']] },
    { beat: 9, min: 6, tension: 6, title: '그림자', loc: 'spot1', ie: 'EXT', dn: 'NIGHT',
      summary: '{A.name}이(가) 바깥에서 그림자처럼 움직인다.',
      conflict: '상대가 먼저 움직이고 있다.',
      lines: [['a', '{S.spot1} 밖. {A.name}, 차에서 내려 건물을 올려다본다.'], ['x', '{A.line2}'], ['a', '{P.name}, 창밖의 움직임을 눈치챈다.'], ['t', '다음 날 아침.']] },
    { beat: 10, min: 5, tension: 7, title: '빼앗긴 단서', loc: 'spot1', ie: 'INT', dn: 'DAY',
      summary: '아침, {S.spot1}이(가) 어지럽혀져 있다. 핵심 단서가 사라졌다.',
      conflict: '{A.name}의 사람이 먼저 손을 썼다.',
      lines: [['a', '아침. {S.spot1}. 상들이 어지럽혀지고, 핵심 단서가 사라졌다.'], ['c', '{C.line}'], ['p', '가져갔어. {A.method}이야.'], ['a', '바닥에 오래된 물건 하나가 남아 있다.']] },
    { beat: 10, min: 4, tension: 8, title: '보관한 거예요', loc: 'spot3', ie: 'INT', dn: 'DAY',
      summary: '{A.name}이(가) 사라진 단서를 들고 태연하게 서 있다.',
      conflict: '“{A.line}”',
      lines: [['a', '{S.spot3}. {A.name}, 사라진 단서를 손에 들고 서 있다.'], ['x', '{A.line}'], ['p', '{P.line}'], ['x', '{A.line2}'], ['a', '{P.name}의 표정이 굳는다.']] },
    { beat: 10, min: 4, tension: 7, title: '자물쇠를 바꿨습니다', loc: 'spot2', ie: 'INT', dn: 'DUSK',
      summary: '{A.name}이(가) 마지막 수를 둔다.',
      conflict: '문이 잠기고, 길이 막힌다.',
      lines: [['a', '저녁. {S.spot2}. {P.name}의 휴대폰에 문자가 떠 있다.'], ['a', '“{A.line2}” — {A.name}.'], ['c', '{C.line2}'], ['p', '사흘을… 사흘로 줄였네.']] },
    { beat: 11, min: 5, tension: 9, title: '모든 것을 잃음 — 무너지다', loc: 'spot2', ie: 'INT', dn: 'NIGHT',
      summary: '{P.name}과(와) {C.name}, 다른 길로 들어가지만 {A.name}에게 발각된다.',
      conflict: '{A.name}의 손이 단서를 빼앗는다.',
      lines: [['a', '밤. {S.spot2}. {P.name}과(와) {C.name}이(가) 들어서는 순간, 불이 켜진다. {A.name}이(가) 서 있다.'], ['x', '{A.line}'], ['p', '{P.line}'], ['c', '안 돼요! 저건 마지막 단서예요!'], ['x', '{A.line2}']] },
    { beat: 11, min: 4, tension: 8, title: '부서진 것', loc: 'spot2', ie: 'INT', dn: 'NIGHT',
      summary: '단서가 산산조각 난다. {P.name}이(가) 무릎을 꿇는다.',
      conflict: '이제 아무것도 남지 않았다.',
      lines: [['a', '{A.name}이(가) 단서를 바닥에 내던진다. 산산조각이 난다.'], ['x', '이제 됐어요. 아무것도 남지 않았어요.'], ['p', '…미안해.'], ['c', '{P.name}… 우리, 끝난 걸까요?'], ['a', '{P.name}, 아무 대답이 없다.']] },
    { beat: 12, min: 6, tension: 5, title: '어두운 밤 — 남겨진 목소리', loc: 'spot1', ie: 'INT', dn: 'NIGHT',
      summary: '깊은 밤, 부서진 단서 속에서 {C.name}이(가) 마지막 조각을 되살린다.',
      conflict: '그 안에는 {P.want}의 열쇠가 되는 목소리가 담겨 있었다.',
      lines: [['a', '깊은 밤. {S.spot1}. {P.name}, 창가에 기대어 앉아 있다.'], ['p', '{P.line2}'], ['c', '살렸어요. 거의 다 들려요.'], ['a', '오래된 목소리가 흐른다. “끝까지 들어 줘.”'], ['p', '…아직 끝난 게 아니야.'], ['t', '3막.']] },
    { beat: 13, min: 6, tension: 7, title: '3막 전환 — 다시 열기', loc: 'spot3', ie: 'INT', dn: 'DAY',
      summary: '3막 전환 — {P.name}, {P.want}을(를) 향해 정면으로 나선다.',
      conflict: '“{A.name}, 돌아가세요. 이제 사람이 많아요.”',
      lines: [['a', '다음 날. {S.spot3}. {P.name}이(가) 준비를 마치고 문을 활짝 연다.'], ['c', '{C.line2}'], ['x', '{A.line2}'], ['p', '{G.theme}. 그 말, 이제 알겠어.'], ['p', '돌아가세요. 이제 사람이 많아요.']] },
    { beat: 14, min: 4, tension: 8, title: '마지막 준비', loc: 'spot2', ie: 'INT', dn: 'NIGHT',
      summary: '사람들이 하나둘 모여든다. 마지막 무대가 준비된다.',
      conflict: '이번에는 물러서지 않는다.',
      lines: [['a', '밤. {S.spot2}. 사람들이 하나둘 모여든다.'], ['c', '{C.line}'], ['p', '시작해.']] },
    { beat: 14, min: 4, tension: 9, title: '최후의 대면', loc: 'spot2', ie: 'INT', dn: 'NIGHT',
      summary: '모두가 지켜보는 앞에서 {A.name}과 마주한다.',
      conflict: '“{A.line}” — 이제 말은 통하지 않는다.',
      lines: [['a', '모두가 지켜보는 앞에서 {A.name}이(가) 맨 뒤에 선다.'], ['x', '{A.line}'], ['p', '그 말은 이제 여기서 하세요.'], ['x', '{A.line2}']] },
    { beat: 14, min: 4, tension: 8, title: '{A.name}의 몰락', loc: 'spot2', ie: 'INT', dn: 'NIGHT',
      summary: '드러난 진실 앞에서 {A.name}이(가) 무너진다.',
      conflict: '{P.name}, 마침내 {P.want}을(를) 이룬다.',
      lines: [['a', '드러난 진실 앞에서 {A.name}이(가) 무너진다.'], ['c', '{C.line2}'], ['p', '{G.themeShort}. 끝까지 봤으니까.'], ['t', '암전.']] },
    { beat: 14, min: 4, tension: 7, title: '남겨진 사람들', loc: 'spot3', ie: 'INT', dn: 'DAY',
      summary: '수습된 뒤, {C.name}과(와) {P.name}이(가) 다음을 이야기한다.',
      conflict: '끝났지만, 남은 사람들의 시간은 이어진다.',
      lines: [['a', '다음 날. {S.spot3}.'], ['c', '이제… 머물러도 돼요?'], ['p', '여기가 우리 자리인데.'], ['c', '{C.line2}']] },
    { beat: 15, min: 8, tension: 5, title: '최종 이미지', loc: 'spot1', ie: 'INT', dn: 'DAY',
      summary: '최종 이미지 — {T.finalImage}',
      conflict: '끝난 이야기 위에 새로운 첫 장면이 시작된다.',
      lines: [['a', '낮. {S.spot1}. {T.finalImage}'], ['a', '{P.name}, 다시 스위치를 올린다.'], ['p', '{G.theme}'], ['c', '{C.line}'], ['a', '빛이 다시 켜지고, 화면이 시작된다.'], ['t', '끝.']] }
  ];

  var TOTAL = GENRES.length * SETTINGS.length * PROTS.length * CONFLICTS.length * TWISTS.length; // 760,320
  var PERM_K = 104729; // TOTAL과 서로소인 소수 — 곱 모듈러로 시드→조합 일대일 치환

  // 시드(0~760319) → 모듈 조합 (일대일, 시드가 다르면 반드시 다른 조합)
  function decode(seed) {
    var s = Number(seed) || 0;
    s = ((Math.floor(s) % TOTAL) + TOTAL) % TOTAL;
    var n = (s * PERM_K) % TOTAL;
    var gi = n % GENRES.length; n = Math.floor(n / GENRES.length);
    var si = n % SETTINGS.length; n = Math.floor(n / SETTINGS.length);
    var pi = n % PROTS.length; n = Math.floor(n / PROTS.length);
    var ci = n % CONFLICTS.length; n = Math.floor(n / CONFLICTS.length);
    var ti = n % TWISTS.length;
    return { seed: s, key: String(s).padStart(6, '0'), gi: gi, si: si, pi: pi, ci: ci, ti: ti };
  }

  function fill(tpl, ctx) {
    return String(tpl).replace(/\{([A-Za-z0-9_.]+)\}/g, function (m, k) {
      var key = k.replace('.', '_');
      return (ctx[key] !== undefined) ? ctx[key] : m;
    });
  }

  function uid(prefix, i) { return prefix + i; }

  // 시드 → 120분 3막 15비트 프로젝트 객체
  function build(seed) {
    var d = decode(seed);
    var G = GENRES[d.gi], S = SETTINGS[d.si], P = PROTS[d.pi], A = CONFLICTS[d.ci], T = TWISTS[d.ti];
    var C = S.ally;
    var ctx = {
      P_name: P.name, P_role: P.role, P_want: P.want, P_flaw: P.flaw, P_voice: P.voice, P_arc: P.arc, P_line: P.line, P_line2: P.line2,
      A_name: A.name, A_role: A.role, A_want: A.want, A_method: A.method, A_stake: A.stake, A_line: A.line, A_line2: A.line2, A_place: A.place,
      C_name: C.name, C_role: C.role, C_want: C.want, C_voice: C.voice, C_line: C.line, C_line2: C.line2,
      S_name: S.name, S_short: S.short, S_place: S.place, S_spot1: S.spot1, S_spot2: S.spot2, S_spot3: S.spot3, S_spot4: S.spot4, S_time: S.time, S_atmosphere: S.atmosphere,
      G_name: G.name, G_tone: G.tone, G_theme: G.theme, G_themeShort: G.themeShort,
      T_name: T.name, T_title: T.title, T_desc: T.desc, T_finalImage: T.finalImage
    };
    var chars = [
      { id: 'c1', name: P.name, role: 'protagonist', color: '#e8b04b', desire: P.want, flaw: P.flaw, voice: P.voice, arc: P.arc },
      { id: 'c2', name: A.name, role: 'antagonist', color: '#d9534f', desire: A.want, flaw: A.flaw + ' — ' + A.method + '으로 밀어붙인다', voice: A.voice, arc: A.arc },
      { id: 'c3', name: C.name, role: 'ally', color: '#4c8dff', desire: C.want, flaw: '성급함 — 일을 키우는 버릇', voice: C.voice, arc: C.role + ' → 끝까지 곁을 지키는 사람' }
    ];
    var scenes = SLOTS.map(function (sl, i) {
      var loc = (sl.loc === 'APLACE') ? A.place : (S[sl.loc] || S.spot1);
      var blocks = [];
      sl.lines.forEach(function (ln) {
        var kind = ln[0], txt = fill(ln[1], ctx);
        if (kind === 'a') blocks.push({ t: 'action', x: txt });
        else if (kind === 't') blocks.push({ t: 'transition', x: txt });
        else if (kind === 'p') { blocks.push({ t: 'character', c: 'c1', x: P.name }); blocks.push({ t: 'dialogue', c: 'c1', x: txt }); }
        else if (kind === 'x') { blocks.push({ t: 'character', c: 'c2', x: A.name }); blocks.push({ t: 'dialogue', c: 'c2', x: txt }); }
        else if (kind === 'c') { blocks.push({ t: 'character', c: 'c3', x: C.name }); blocks.push({ t: 'dialogue', c: 'c3', x: txt }); }
      });
      return {
        id: uid('sc', i + 1), beat: sl.beat, title: fill(sl.title, ctx), location: loc,
        ie: sl.ie, dn: sl.dn, min: sl.min, tension: sl.tension,
        chars: ['c1', 'c2', 'c3'], tags: (sl.beat === 4 || sl.beat === 9 || sl.beat === 6 || sl.beat === 13) ? ['twist'] : [],
        summary: fill(sl.summary, ctx), conflict: fill(sl.conflict, ctx), lines: blocks
      };
    });
    var project = {
      id: 'p-factory-' + d.key + '-' + Date.now().toString(36),
      title: T.title + ' · ' + S.short,
      genre: 'thriller',
      logline: P.name + '(' + P.role + ') — ' + P.want + '. ' + A.name + '(' + A.role + ')의 압박: ' + A.method + '. 그런데, ' + T.desc + '.',
      synopsis: S.name + '. ' + G.tone + '. ' + P.name + '(' + P.role + ') — 그러나 ' + P.flaw + '. 그러던 어느 날 ' + S.spot4 + '에서 단서를 발견하고, ' + C.name + '(' + C.role + ')과 함께 파헤치기 시작한다. 그러나 ' + A.name + '(' + A.role + ')의 목표는 ' + A.want + '. 그 앞에서 ' + A.stake + '. 장르 ' + G.name + ' · 배경 ' + S.name + ' · 반전 ' + T.name + ' — ' + T.desc + '.',
      targetMin: 120,
      factorySeed: d.key,
      factory: { genre: G.name, setting: S.name, prot: P.name + '(' + P.role + ')', conflict: A.name + '(' + A.role + ')', twist: T.name, combo: d.gi + '-' + d.si + '-' + d.pi + '-' + d.ci + '-' + d.ti },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      chars: chars,
      scenes: scenes,
      foreshadows: [
        { id: 'f1', label: T.foreshadow, plant: 'sc5', payoff: 'sc12', note: '촉발 사건에서 심은 복선 → 중간점에서 회수' },
        { id: 'f2', label: A.foreshadow, plant: 'sc7', payoff: 'sc22', note: '갈등의 제안에서 심은 복선 → 최후의 대면에서 회수' }
      ]
    };
    return project;
  }

  window.SM_FACTORY = {
    GENRES: GENRES, SETTINGS: SETTINGS, PROTS: PROTS, CONFLICTS: CONFLICTS, TWISTS: TWISTS, SLOTS: SLOTS,
    TOTAL: TOTAL, decode: decode, build: build
  };
})();
