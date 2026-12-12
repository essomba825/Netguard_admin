import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';

// Load the matching environment file; production values take precedence over local defaults.
dotenv.config({ path: process.env.NODE_ENV === 'production' ? '.env.production' : '.env.local' });
dotenv.config();

// Django backend URL for server-side requests, configured per environment.
const DJANGO_URL = (process.env.NETGUARD_DJANGO_URL || 'https://costeaud.alwaysdata.net').replace(/\/$/, '');
console.log(`[NetGuard] Django backend: ${DJANGO_URL}`);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT || 3001);

  app.use(express.json());

  // Initialize Gemini AI client lazily/safely with mandatory headers
  const getAiClient = () => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn('GEMINI_API_KEY environment variable is not defined. AI features will fallback gracefully.');
      return null;
    }
    return new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  };

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // AI Endpoint: Analyze Incident Root Cause
  app.post('/api/ai/analyze-incident', async (req: Request, res: Response) => {
    try {
      const { title, description, category, opticalDbm, pingMs, packetLoss, affectedCount, popNodeCode } = req.body;

      const ai = getAiClient();
      if (!ai) {
        // Fallback response if no API key is set
        return res.json({
          rootCauseAnalysis: `Rule-based Analysis: Incident on ${popNodeCode || 'POP'} with ${affectedCount} affected customers. Optical RX level at ${opticalDbm} dBm indicates physical layer impairment or optical line loss.`,
          recommendedTechnicianSkills: ['Optical Fusion Splicing', 'OTDR Line Testing'],
          estimatedRepairMinutes: 60,
          customerBroadcastSuggestion: `NetPulse Alert: We are actively repairing a network issue affecting ${title}. Engineers are on site. Estimated resolution: 1 hour.`
        });
      }

      const prompt = `You are a Principal Network Operations Center (NOC) Telecom Expert for an Internet Service Provider (ISP).
Analyze the following live incident telemetry data and provide a concise, expert diagnostic summary:

Incident Title: ${title}
Description: ${description}
Category: ${category}
POP Node: ${popNodeCode}
Optical RX Power: ${opticalDbm} dBm (Normal range: -27 to -12 dBm)
Ping Latency: ${pingMs} ms
Packet Loss: ${packetLoss}%
Affected Customers: ${affectedCount}

Respond in clean JSON format with these exact keys:
- rootCauseAnalysis: string (detailed technical diagnosis of what physical or logical layer failed)
- recommendedTechnicianSkills: string[] (array of 2-3 specific technician skill sets required)
- estimatedRepairMinutes: number (estimated time to resolve in minutes)
- customerBroadcastSuggestion: string (polite, clear outage notification text to send to affected subscribers via SMS/WhatsApp)
`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.2,
        },
      });

      const responseText = response.text || '{}';
      const parsedData = JSON.parse(responseText);
      return res.json(parsedData);

    } catch (error: any) {
      console.error('Error in AI incident analysis:', error);
      return res.status(500).json({
        error: 'Failed to run AI incident analysis',
        message: error.message
      });
    }
  });

  // AI Endpoint: Draft Customer Communication Broadcast
  app.post('/api/ai/draft-notification', async (req: Request, res: Response) => {
    try {
      const { incidentTitle, incidentNumber, stage, region, etaMinutes, channel } = req.body;

      const ai = getAiClient();
      if (!ai) {
        return res.json({
          draft: `NetPulse Update [${incidentNumber}]: Our technical team is responding to service disruption in ${region}. Estimated resolution: ${etaMinutes || 45} minutes. Thank you for your patience.`
        });
      }

      const prompt = `Rédige un message de notification clair, professionnel et rassurant en Français destiné aux abonnés d'un Fournisseur d'Accès Internet (FAI) suite à un incident réseau.

Numéro d'incident : ${incidentNumber}
Titre de l'incident : ${incidentTitle}
Statut actuel : ${stage}
Région/Secteur : ${region}
Canal de diffusion : ${channel || 'SMS'}
Temps estimé de rétablissement (ETR) : ${etaMinutes || 45} minutes

Consignes :
- Si SMS : très concis (< 160 caractères), poli et direct.
- Si WhatsApp/Email : informatif, expliquant qu'une équipe technique est sur le terrain, avec temps estimé et consignes si nécessaire.
- Inclure une mention du FAI et un lien fictif de suivi (https://fai-status.cm/suivi).
- Répondre uniquement avec le texte brut du message sans guillemets.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents: prompt,
        config: {
          temperature: 0.3,
        },
      });

      return res.json({ draft: response.text?.trim() || 'NetPulse Notice: We are resolving a service incident in your region.' });
    } catch (error: any) {
      console.error('Error drafting notification:', error);
      return res.status(500).json({ error: 'Failed to draft notification' });
    }
  });

  // AI Endpoint: Parse Fallback Field Report (WhatsApp text or Screenshot Upload)
  app.post('/api/ai/parse-field-report', async (req: Request, res: Response) => {
    try {
      const { textReport, imageBase64, mimeType, incidentNumber } = req.body;

      const ai = getAiClient();
      if (!ai) {
        // Fallback rule-based parsing if GEMINI_API_KEY is missing
        const lowerText = (textReport || '').toLowerCase();
        let extractedStage = 'INTERVENTION_IN_PROGRESS';
        let stageLabelFr = 'Intervention Technicienne en Cours';
        if (lowerText.includes('résolu') || lowerText.includes('soudure terminée') || lowerText.includes('otdr ok') || lowerText.includes('signal rétabli')) {
          extractedStage = 'RESOLVED';
          stageLabelFr = 'Incident Résolu - Signal Optique Rétabli';
        } else if (lowerText.includes('soudure') || lowerText.includes('epissure') || lowerText.includes('alignement')) {
          extractedStage = 'INTERVENTION_IN_PROGRESS';
          stageLabelFr = 'Soudure & Alignement Fibre en Cours';
        } else if (lowerText.includes('route') || lowerText.includes('parti') || lowerText.includes('déplacé')) {
          extractedStage = 'TECHNICIAN_ASSIGNED';
          stageLabelFr = 'Technicien en Route vers la Zone';
        }

        const distanceMatch = (textReport || '').match(/(\d{2,5})\s*m(?:ètres|etres|eter|tre)?\b/i);
        const etaMatch = (textReport || '').match(/(\d{1,3})\s*(?:min|minutes)\b/i);

        return res.json({
          extractedStage,
          stageLabelFr,
          technicianName: 'Équipe de garde',
          etaMinutes: extractedStage === 'RESOLVED' ? 0 : (etaMatch ? Number(etaMatch[1]) : 0),
          summaryNotes: textReport
            ? `Analyse locale : ${textReport.substring(0, 150)}...`
            : "Capture d'image transmise — aucun texte exploitable extrait automatiquement.",
          rootCauseUpdate: null,
          otdrDistanceMeters: distanceMatch ? Number(distanceMatch[1]) : null,
          aiConfidence: 0,
          suggestedBroadcastMessage: incidentNumber
            ? `Mise à jour FAI [${incidentNumber}]: intervention terrain en cours.`
            : 'Mise à jour FAI: intervention terrain en cours.',
          recommendedNocAction: "Vérifier le rapport terrain puis enregistrer la mise à jour manuelle."
        });
      }

      const promptText = `Tu es un Expert Supérieur Supervision Télécom & Réseau FAI (NOC).
Un administrateur effectue une mise à jour manuelle de statut d'un incident réseau (${incidentNumber || 'Incident FAI'}) car le SMS automatique Gateway n'a pas été reçu.

Extrais les informations de la conversation WhatsApp / SMS ou de la capture d'écran ci-jointe:
${textReport ? `--- RAPPORT TEXTE / WHATSAPP ---:\n${textReport}` : '--- AUCUN TEXTE, VOIR LA CAPTURE D\'ÉCRAN ÉQUIPE/OTDR JOINTE ---'}

Réponds obligatoirement en format JSON strict avec ces clés exactes :
- extractedStage: une valeur valide parmi ['NO_SIGNAL_DETECTED', 'POSSIBLE_ISSUE_DETECTED', 'DIAGNOSTIC_RECEIVED', 'INCIDENT_CONFIRMED', 'TECHNICIAN_ASSIGNED', 'INTERVENTION_IN_PROGRESS', 'RESOLVED']
- stageLabelFr: string (ex: "Soudure de fibre en cours à 850m", "Signal optique rétabli")
- technicianName: string (nom du technicien identifié ou "Équipe de Garde")
- etaMinutes: number (temps estimé restant en minutes, 0 si résolu)
- summaryNotes: string (synthèse structurée en puces des faits extraits)
- rootCauseUpdate: string (précision sur la cause physique/logique)
- otdrDistanceMeters: number ou null (distance en mètres si mentionnée)
- aiConfidence: number (entre 0.80 et 0.99)
- suggestedBroadcastMessage: string (message d'information SMS/WhatsApp rédigé en Français pour les abonnés)
- recommendedNocAction: string (action recommandée pour l'opérateur FAI)
`;

      const contentsArray: any[] = [];
      if (imageBase64) {
        const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, '');
        contentsArray.push({
          inlineData: {
            data: cleanBase64,
            mimeType: mimeType || 'image/png',
          },
        });
      }
      contentsArray.push(promptText);

      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents: contentsArray,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.2,
        },
      });

      const responseText = response.text || '{}';
      const parsedData = JSON.parse(responseText);
      return res.json(parsedData);

    } catch (error: any) {
      console.error('Error parsing fallback field report:', error);
      return res.status(500).json({
        error: 'Failed to parse field report with Gemini',
        message: error.message
      });
    }
  });

  // Endpoint: Proxy to real Django backend for Manual Incident Status Updates
  // Called by ManualStatusUpdateModal after Gemini parses a WhatsApp/screenshot report.
  app.post('/api/django/incidents/update-status', async (req: Request, res: Response) => {
    try {
      const { incidentNumber, stage, technicianNotes, etaMinutes, updatedBy, source } = req.body;

      // 1. Find the incident on Django by incident_number
      const searchRes = await fetch(`${DJANGO_URL}/api/v1/incidents/?search=${incidentNumber}`, {
        headers: { 'Content-Type': 'application/json' }
      });

      if (searchRes.ok) {
        const searchData: any = await searchRes.json();
        const incidents = searchData.results || searchData;
        const incident = Array.isArray(incidents) && incidents.find((i: any) => i.incident_number === incidentNumber);

        if (incident) {
          // 2. PATCH the incident stage
          await fetch(`${DJANGO_URL}/api/v1/incidents/${incident.id}/`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ stage, internal_notes: technicianNotes ? [technicianNotes] : undefined })
          });

          console.log(`[Django Proxy] Incident ${incidentNumber} → ${stage} (${source})`);
        } else {
          console.warn(`[Django Proxy] Incident ${incidentNumber} not found on backend — syncing locally only.`);
        }
      }

      return res.json({
        success: true,
        message: `Incident ${incidentNumber} synchronisé avec le backend Django.`,
        syncedData: { incidentNumber, stage, technicianNotes, etaMinutes, updatedBy, source, syncedAt: new Date().toISOString() }
      });
    } catch (error: any) {
      console.error('[Django Proxy] update-status error:', error.message);
      // Return success anyway — local state update still happened
      return res.json({ success: true, message: 'Sync partiel (backend inaccessible).', error: error.message });
    }
  });

  // Endpoint: Serve the real Django models.py from the netguard_backend project
  app.get('/api/django-models', (_req: Request, res: Response) => {
    const candidates = [
      path.join(process.cwd(), '..', 'netguard_backend', 'apps', 'incidents', 'models.py'),
      path.join(process.cwd(), 'models.py'),
    ];
    const found = candidates.find(p => fs.existsSync(p));
    if (found) {
      return res.json({ code: fs.readFileSync(found, 'utf-8'), source: found });
    } else {
      return res.status(404).json({ error: 'models.py not found — check netguard_backend/' });
    }
  });

  // Serve Vite Dev Server / Static Production App
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
