// 필요한 라이브러리 설치 명령어: npm install express multer form-data crypto node-fetch@2
const express = require('express');
const multer = require('multer');
const formData = require('form-data');
const crypto = require('crypto');
const fetch = require('node-fetch');

const app = express();
const upload = multer({ storage: multer.memoryStorage() });

// ▼▼▼ 회원님의 키 정보가 여기에 입력되었습니다 ▼▼▼
const acrCloudOptions = {
    host: 'identify-ap-southeast-1.acrcloud.com',
    access_key: 'c2f4bfc471852184a06c21211e79340',
    access_secret: 'fMXjV5jUT2ZaDHy2vC0cJBSQz6rEwJ0LrvsyOr0jY',
};
// ▲▲▲ 회원님의 키 정보가 여기에 입력되었습니다 ▲▲▲

// ACRCloud API 요청에 필요한 서명을 생성하는 함수
function buildStringToSign(method, uri, accessKey, dataType, signatureVersion, timestamp) {
    return [method, uri, accessKey, dataType, signatureVersion, timestamp].join('\n');
}

function sign(signString, accessSecret) {
    return crypto.createHmac('sha1', accessSecret).update(Buffer.from(signString, 'utf-8')).digest().toString('base64');
}

// 프론트엔드에서 오는 요청을 처리하는 부분
app.post('/identify', upload.single('sample'), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ status: { msg: 'No audio file uploaded.', code: 400 } });
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const stringToSign = buildStringToSign('POST', '/v1/identify', acrCloudOptions.access_key, 'audio', '1', timestamp);
    const signature = sign(stringToSign, acrCloudOptions.access_secret);

    const form = new formData();
    form.append('sample', req.file.buffer, { filename: 'sample.webm' });
    form.append('access_key', acrCloudOptions.access_key);
    form.append('data_type', 'audio');
    form.append('signature_version', '1');
    form.append('signature', signature);
    form.append('timestamp', timestamp);

    try {
        const response = await fetch(`https://${acrCloudOptions.host}/v1/identify`, {
            method: 'POST',
            body: form,
            headers: form.getHeaders(),
        });
        const result = await response.json();
        res.json(result);
    } catch (error) {
        console.error("ACRCloud 요청 오류:", error);
        res.status(500).json({ status: { msg: 'Error connecting to ACRCloud.', code: 500 } });
    }
});

// HTML 파일을 서비스하기 위해 추가
app.get('/', (req, res) => {
    res.sendFile(__dirname + '/index.html');
});

// 서버 실행
const PORT = 3000;
app.listen(PORT, () => {
    console.log(`서버가 http://localhost:${PORT} 에서 실행 중입니다.`);
});