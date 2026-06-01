import express from 'express';
import axios from 'axios';

const router = express.Router();

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;

router.post('/generate-suggestions', async (req, res) => {
  try {
    const { tags, cvText } = req.body;

    const prompt = `
    En tant qu'assistant IA travaillant pour Sotetel, générez 3 idées de projets de stage en FRANÇAIS.
    Compétences du stagiaire: ${tags.join(', ')}.
    ${cvText ? `Informations supplémentaires du CV: ${cvText}` : ''}
    
    Chaque projet doit STRICTEMENT suivre ce format:
    
    1. [TITRE] Un titre clair et concis en français
    2. [DESCRIPTION] 1-2 phrases en français
    3. [TECHNOLOGIES] Liste comma-separated des technologies requises
    4. [DIFFICULTE] Débutant/Intermédiaire/Avancé
    
    Exemple:
    
    1. [TITRE] Développement d'une interface de gestion des tickets clients
    2. [DESCRIPTION] Création d'un dashboard pour suivre les tickets clients avec statistiques et notifications
    3. [TECHNOLOGIES] React, Node.js, MongoDB
    4. [DIFFICULTE] Intermédiaire
    
    Directives importantes:
    - Commencez chaque ligne par le numéro du projet (1., 2., 3.) suivi du type entre crochets
    - Ne sautez aucune ligne
    - Gardez exactement ce format pour les 3 projets
    - Répondez UNIQUEMENT en français
    - Pas de texte supplémentaire avant ou après les projets
    `;

    const response = await axios.post(
      'https://openrouter.ai/api/v1/chat/completions',
      {
        model: "mistralai/mistral-7b-instruct", 
        messages: [{ role: "user", content: prompt }],
      },
      {
        headers: {
          'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json',
        },
      }
    );

    const rawText = response.data.choices[0].message.content;

    // Split into projects
    const projectBlocks = rawText.split(/\n\n(?=\d\.)/);
    const suggestions = [];
    
    for (const block of projectBlocks) {
      const lines = block.split('\n').map(line => line.trim()).filter(line => line);
      
      if (lines.length >= 4) {
        const suggestion = {
          title: lines[0].replace(/^\d\.\s*\[TITRE\]\s*/i, '').trim(),
          description: lines[1].replace(/^\d\.\s*\[DESCRIPTION\]\s*/i, '').trim(),
          technologies: lines[2].replace(/^\d\.\s*\[TECHNOLOGIES\]\s*/i, '').trim(),
          difficulty: lines[3].replace(/^\d\.\s*\[DIFFICULTE\]\s*/i, '').trim()
        };
        
        // Basic validation
        if (suggestion.title && suggestion.description) {
          suggestions.push(suggestion);
        }
      }
    }
    
    res.json({ suggestions });
    
  } catch (error) {
    console.error('[AI Suggestion Error]', error?.response?.data || error.message);
    res.status(500).json({ error: "Échec de la génération d'idées de projet." });
  }
});

export default router;
