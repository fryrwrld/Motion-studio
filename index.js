require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json({limit:'30mb'}));
app.use(express.static(path.join(__dirname, '..', 'public')));

const token = process.env.REPLICATE_API_TOKEN;
const model = process.env.REPLICATE_MODEL;
const imageField = process.env.MODEL_IMAGE_FIELD || 'image';
const promptField = process.env.MODEL_PROMPT_FIELD || 'prompt';
const durationField = process.env.MODEL_DURATION_FIELD || 'duration';

app.get('/api/health', (_req,res) => res.json({ok:true, provider: token && model ? 'configured' : 'needs-configuration'}));

app.post('/api/generate', async (req,res) => {
  try {
    if (!token || !model) return res.status(503).json({error:'Cloud AI setup is incomplete. Add REPLICATE_API_TOKEN and REPLICATE_MODEL in Replit Secrets.'});
    const {image,prompt,duration=5} = req.body || {};
    if (!image || typeof image !== 'string' || !/^data:image\\/(png|jpeg|jpg|webp);base64,/.test(image)) return res.status(400).json({error:'Please upload a supported image (PNG, JPEG or WebP).'});
    if (!prompt || typeof prompt !== 'string' || prompt.length > 2000) return res.status(400).json({error:'Please enter a motion prompt of up to 2,000 characters.'});
    const input = {[imageField]:image,[promptField]:prompt,[durationField]:Number(duration)};
    const response = await fetch(`https://api.replicate.com/v1/models/${model}/predictions`, {
      method:'POST',
      headers:{'Authorization':`Bearer ${token}`,'Content-Type':'application/json','Prefer':'wait=1'},
      body:JSON.stringify({input})
    });
    const data = await response.json();
    if (!response.ok) return res.status(response.status).json({error:data.detail || data.title || 'Replicate request failed'});
    res.json({id:data.id,status:data.status,output:data.output || null,error:data.error || null});
  } catch (e) { res.status(500).json({error:e.message || 'Unexpected server error'}); }
});

app.get('/api/jobs/:id', async (req,res) => {
  try {
    if (!token) return res.status(503).json({error:'Replicate API token is not configured.'});
    const response = await fetch(`https://api.replicate.com/v1/predictions/${encodeURIComponent(req.params.id)}`, {
      headers:{'Authorization':`Bearer ${token}`}
    });
    const data = await response.json();
    if (!response.ok) return res.status(response.status).json({error:data.detail || 'Could not retrieve prediction'});
    res.json({id:data.id,status:data.status,output:data.output || null,error:data.error || null});
  } catch (e) { res.status(500).json({error:e.message || 'Unexpected server error'}); }
});

const port = process.env.PORT || 3000;
app.listen(port, '0.0.0.0', () => console.log(`Motion Studio listening on ${port}`));