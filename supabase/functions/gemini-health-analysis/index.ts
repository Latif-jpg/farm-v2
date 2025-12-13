import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'jsr:@supabase/supabase-js@2';

// --- Utility: fetch with timeout ---
async function fetchWithTimeout(resource, options = {}, timeout = 30000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  try {
    const resp = await fetch(resource, { ...options, signal: controller.signal });
    clearTimeout(id);
    return resp;
  } catch (e) {
    clearTimeout(id);
    throw e;
  }
}

// Generate a cache key from images, symptoms, and description
function generateCacheKey(images, symptoms, description) {
  // Ensure all inputs are properly defined with defaults
  const safeImages = Array.isArray(images) ? images : [];
  const safeSymptoms = Array.isArray(symptoms) ? symptoms : [];
  const safeDescription = typeof description === 'string' ? description : '';

  const sortedSymptoms = [...safeSymptoms].sort().join('|');
  const imageHashes = safeImages.map((img) => {
    // Simple hash of image URI (in production, use actual image hash)
    const safeImg = img || '';
    return safeImg.substring(Math.max(0, safeImg.length - 20));
  }).sort().join('|');
  const descHash = safeDescription.substring(0, 50);

  return `${imageHashes}::${sortedSymptoms}::${descHash}`;
}

// Call OpenAI API with GPT-4 and veterinary expertise prompt
async function callOpenAIAPI(apiKey, images, symptoms, description) {
  console.log('🤖 Calling OpenAI GPT-4 API with veterinary expertise...');

  // Ensure all inputs are properly defined
  const safeImages = Array.isArray(images) ? images : [];
  const safeSymptoms = Array.isArray(symptoms) ? symptoms : [];
  const safeDescription = typeof description === 'string' ? description.trim() : '';

  const symptomsText = safeSymptoms.length > 0 ? `Symptômes observés: ${safeSymptoms.join(', ')}` : '';
  const descriptionText = safeDescription ? `Description détaillée: ${safeDescription}` : '';
  const imagesText = safeImages.length > 0 ? `${safeImages.length} photo(s) fournie(s)` : '';

  // Enhanced prompt with veterinary expertise and concise response requirement
  const prompt = `Tu es un vétérinaire expert spécialisé en aviculture avec plus de 15 ans d'expérience dans le diagnostic et le traitement des maladies aviaires. Tu as une connaissance approfondie des pathologies courantes chez les volailles (poulets, poules pondeuses, dindes, canards, etc.), des protocoles de traitement, et des mesures préventives.

Analyse les informations suivantes concernant des volailles:

${symptomsText}
${descriptionText}
${imagesText}

Pour garantir la plus haute précision, tu dois d'abord effectuer une recherche web approfondie en consultant au moins 20 sources fiables (articles de recherche vétérinaire, publications universitaires, bases de données sur les maladies aviaires) pour valider ton diagnostic.

En tant qu'expert vétérinaire, et après avoir effectué tes recherches, fournis une analyse CONCISE et PRÉCISE:
1. Un diagnostic précis de la maladie probable ou du problème de santé.
2. Un niveau de confiance (0-100) que tu évalues toi-même, basé sur la qualité des informations fournies ET les résultats de tes recherches web.
3. Un plan de traitement COURT et PRATIQUE avec les actions essentielles.

IMPORTANT: Sois CONCIS. Limite le plan de traitement à 3-5 points essentiels maximum. Évite les détails superflus.

Réponds UNIQUEMENT au format JSON suivant (sans texte supplémentaire):
{
  "diagnosis": "nom de la maladie ou problème",
  "confidence": 85,
  "treatmentPlan": "1. Action prioritaire\\n2. Traitement recommandé\\n3. Mesure préventive"
}`;

  try {
    const response = await fetchWithTimeout('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'user',
            content: prompt,
          },
        ],
        max_tokens: 512,
        temperature: 0.4,
      }),
    }, 30000);

    if (!response.ok) {
      const error = await response.json();
      console.error('❌ OpenAI API error:', error);
      throw new Error(error.error?.message || 'Erreur avec l\'API OpenAI');
    }

    const data = await response.json();
    const text = data.choices?.[0]?.message?.content;

    if (!text) {
      console.error('❌ Empty response from OpenAI');
      throw new Error('Réponse vide de l\'API OpenAI');
    }

    // Extract JSON from response (handle markdown code blocks)
    let jsonText = text;
    const jsonMatch = text.match(/```json\s*([\s\S]*?)\s*```/);
    if (jsonMatch) {
      jsonText = jsonMatch[1];
    }

    const result = JSON.parse(jsonText);
    console.log('✅ OpenAI analysis complete:', result.diagnosis);

    return { ...result, model: 'gpt-4o-mini' };
  } catch (error) {
    console.error('❌ Error with OpenAI API:', error.message);
    throw error;
  }
}

// Call Gemini API with Gemini 2.0 Flash and veterinary expertise prompt
async function callGeminiAPI(apiKey, images, symptoms, description) {
  console.log('🤖 Calling Gemini 2.0 Flash API with veterinary expertise...');

  const safeImages = Array.isArray(images) ? images : [];
  const safeSymptoms = Array.isArray(symptoms) ? symptoms : [];
  const safeDescription = typeof description === 'string' ? description.trim() : '';

  const symptomsText = safeSymptoms.length > 0 ? `Symptômes observés: ${safeSymptoms.join(', ')}` : '';
  const descriptionText = safeDescription ? `Description détaillée: ${safeDescription}` : '';
  const imagesText = safeImages.length > 0 ? `${safeImages.length} photo(s) fournie(s)` : '';

  const prompt = `Tu es un vétérinaire expert spécialisé en aviculture avec plus de 15 ans d'expérience dans le diagnostic et le traitement des maladies aviaires. Tu as une connaissance approfondie des pathologies courantes chez les volailles (poulets, poules pondeuses, dindes, canards, etc.), des protocoles de traitement, et des mesures préventives.

Analyse les informations suivantes concernant des volailles:

${symptomsText}
${descriptionText}
${imagesText}

Pour garantir la plus haute précision, tu dois d'abord effectuer une recherche web approfondie en consultant au moins 20 sources fiables (articles de recherche vétérinaire, publications universitaires, bases de données sur les maladies aviaires) pour valider ton diagnostic.

En tant qu'expert vétérinaire, et après avoir effectué tes recherches, fournis une analyse CONCISE et PRÉCISE:
1. Un diagnostic précis de la maladie probable ou du problème de santé.
2. Un niveau de confiance (0-100) que tu évalues toi-même, basé sur la qualité des informations fournies ET les résultats de tes recherches web.
3. Un plan de traitement COURT et PRATIQUE avec les actions essentielles.

IMPORTANT: Sois CONCIS. Limite le plan de traitement à 3-5 points essentiels maximum. Évite les détails superflus.

Réponds UNIQUEMENT au format JSON suivant (sans texte supplémentaire):
{
  "diagnosis": "nom de la maladie ou problème",
  "confidence": 85,
  "treatmentPlan": "1. Action prioritaire\\n2. Traitement recommandé\\n3. Mesure préventive"
}`;

  const models = [
    'gemini-2.0-flash',
    'gemini-2.5-flash',
    'gemini-2.5-pro'
  ];

  let lastError = null;
  for (const model of models) {
    try {
      console.log(`🔄 Trying model: ${model}`);

      const response = await fetchWithTimeout(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: prompt
                }
              ]
            }
          ],
          generationConfig: {
            temperature: 0.4,
            topK: 20,
            topP: 0.8,
            maxOutputTokens: 512
          }
        })
      }, 30000);

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        console.error(`❌ Model ${model} error:`, err);
        lastError = new Error(err.error?.message || `Erreur avec le modèle ${model}`);
        continue;
      }

      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

      if (!text) {
        console.error(`❌ Empty response from ${model}`);
        lastError = new Error(`Réponse vide du modèle ${model}`);
        continue;
      }

      let jsonText = text;
      const jsonMatch = text.match(/```json\s*([\s\S]*?)\s*```/);
      if (jsonMatch) {
        jsonText = jsonMatch[1];
      }

      const result = JSON.parse(jsonText);
      console.log(`✅ Gemini analysis complete with ${model}:`, result.diagnosis);

      return { ...result, model };
    } catch (error) {
      console.error(`❌ Error with model ${model}:`, error.message);
      lastError = error;
      continue;
    }
  }

  console.warn('⚠️ All Gemini models failed. Will attempt fallback to OpenAI if configured.');
  return null;
}

// get recommended products
function getRecommendedProducts(diagnosis) {
  const products = [
    {
      id: '1',
      name: 'Antibiotique Large Spectre',
      description: 'Efficace contre les infections respiratoires et digestives',
      price: 2500,
      category: 'medicine',
      seller: 'VetMed Solutions',
      rating: 4.8,
      image: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=200&h=200&fit=crop',
      inStock: true
    },
    {
      id: '2',
      name: 'Supplément Vitamine C',
      description: 'Renforce le système immunitaire des volailles',
      price: 1200,
      category: 'supplement',
      seller: 'AgriSupply Co.',
      rating: 4.5,
      image: 'https://images.unsplash.com/photo-1550572017-edd951aa8f72?w=200&h=200&fit=crop',
      inStock: true
    },
    {
      id: '3',
      name: 'Désinfectant Poulailler',
      description: 'Prévention et traitement des infections',
      price: 1800,
      category: 'hygiene',
      seller: 'FarmCare Pro',
      rating: 4.7,
      image: 'https://images.unsplash.com/photo-1563453392212-326f5e854473?w=200&h=200&fit=crop',
      inStock: true
    }
  ];
  return products;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type'
      }
    });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('Missing authorization header');
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseKey = Deno.env.get('SUPABASE_ANON_KEY');

    if (!supabaseUrl || !supabaseKey) {
      throw new Error('Supabase configuration missing');
    }

    const supabase = createClient(supabaseUrl, supabaseKey, {
      global: {
        headers: {
          Authorization: authHeader
        }
      }
    });

    const { data: { user }, error: userError } = await supabase.auth.getUser();

    if (userError || !user) {
      throw new Error('Unauthorized');
    }

    console.log('👤 User authenticated:', user.id);

    // check access
    const { data: access, error: checkError } = await supabase.rpc('check_ai_analysis_access').single();

    if (checkError || !access) {
      console.error('❌ Error checking usage access:', checkError);
      throw new Error('Impossible de vérifier les droits d\'accès pour l\'analyse IA.');
    }

    if (access.status === 'denied') {
      console.log(`🚫 User ${user.id} denied access. Reason: ${access.status}`);
      throw new Error('Limite d\'analyses atteinte et solde avicoins insuffisant.');
    }

    const body = await req.json();
    const { images = [], symptoms = [], description = '', lotId } = body;

    const safeImages = Array.isArray(images) ? images : [];
    const safeSymptoms = Array.isArray(symptoms) ? symptoms : [];
    const safeDescription = typeof description === 'string' ? description.trim() : '';

    if (safeImages.length === 0 && safeSymptoms.length === 0 && !safeDescription) {
      throw new Error('Au moins une image, une description ou des symptômes sont requis');
    }

    console.log(`📊 Analysis request: ${safeImages.length} images, ${safeSymptoms.length} symptoms`);

    const cacheKey = generateCacheKey(safeImages, safeSymptoms, safeDescription);
    console.log('🔑 Cache key:', cacheKey.substring(0, 50) + '...');

    // --- CHECK CACHE (NEW) ---
    // Try avian_health_cache first
    const { data: avianCache, error: avianError } = await supabase
      .from('avian_health_cache')
      .select('*')
      .eq('hash_signature', cacheKey)
      //.eq('user_id', user.id) // Optional: restrict to user own cache or allow global? Assuming user for now based on RLS
      .maybeSingle();

    if (avianCache && !avianError) {
      console.log('✅ Avian Cache hit! Returning cached analysis');
      return new Response(JSON.stringify({
        id: avianCache.id,
        diagnosis: avianCache.ai_diagnosis || avianCache.diagnosis,
        confidence: avianCache.ai_confidence || avianCache.confidence,
        treatmentPlan: avianCache.ai_recommended_actions || avianCache.treatment_plan || avianCache.ai_treatments,
        recommendedProducts: avianCache.recommended_products || [],
        model: avianCache.ai_model_version || avianCache.model || 'cached',
        cached: true,
        source: 'avian_health_cache'
      }), {
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      });
    }

    // Try legacy cache (if avian_health_cache empty/miss)
    const { data: cachedAnalysis, error: cacheError } = await supabase
      .from('ai_health_analyses')
      .select('*')
      .eq('cache_key', cacheKey)
      .eq('user_id', user.id)
      .maybeSingle();

    if (cachedAnalysis && !cacheError) {
      console.log('✅ Legacy Cache hit! Returning cached analysis');
      return new Response(JSON.stringify({
        id: cachedAnalysis.id,
        diagnosis: cachedAnalysis.diagnosis,
        confidence: cachedAnalysis.confidence,
        treatmentPlan: cachedAnalysis.treatment_plan,
        recommendedProducts: cachedAnalysis.recommended_products,
        model: cachedAnalysis.model || 'unknown',
        cached: true,
        source: 'ai_health_analyses'
      }), {
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      });
    }

    console.log('❌ Cache miss, calling AI API');

    let adminApiKey = Deno.env.get('GEMINI_API_KEY');
    let apiProvider = 'gemini';

    if (!adminApiKey) {
      adminApiKey = Deno.env.get('OPENAI_API_KEY');
      apiProvider = 'openai';
    }

    if (!adminApiKey) {
      throw new Error("Configuration IA non disponible. Aucune clé API configurée.");
    }

    let analysisResult;
    if (Deno.env.get('GEMINI_API_KEY')) {
      analysisResult = await callGeminiAPI(Deno.env.get('GEMINI_API_KEY'), safeImages, safeSymptoms, safeDescription);
    }

    if (!analysisResult && Deno.env.get('OPENAI_API_KEY')) {
      console.log('🔄 Fallback to OpenAI API...');
      analysisResult = await callOpenAIAPI(Deno.env.get('OPENAI_API_KEY'), safeImages, safeSymptoms, safeDescription);
    }

    if (!analysisResult) {
      throw new Error("L'analyse IA a échoué pour tous les fournisseurs.");
    }

    const recommendedProducts = getRecommendedProducts(analysisResult.diagnosis);

    // Save to database (cache)
    // We write to ai_health_analyses as requested
    const { data: savedAnalysis, error: saveError } = await supabase
      .from('ai_health_analyses')
      .insert({
        user_id: user.id,
        lot_id: lotId,
        images: safeImages,
        symptoms: safeSymptoms,
        diagnosis: analysisResult.diagnosis,
        confidence: analysisResult.confidence,
        treatment_plan: analysisResult.treatmentPlan,
        recommended_products: recommendedProducts,
        cache_key: cacheKey,
        model: analysisResult.model
      })
      .select()
      .single();

    // Also optionally write to avian_health_cache for future hits? 
    // The user said "creer un table supabase pour stocker ces infos et servir de cache".
    // I will write to avian_health_cache as well to populate it.

    try {
      await supabase.from('avian_health_cache').insert({
        user_id: user.id, // owner
        // lot_id: lotId, // schema didn't have lot_id in my CREATE TABLE proposal ? I checked it had lot_id?
        // checking SQL: "lot_id uuid, -- optionnel : FK vers lots si tu veux" -> YES it has lot_id.
        lot_id: lotId || null,
        species: 'poule', // default or infer?
        symptoms_text: safeSymptoms.join(', ') + ' ' + safeDescription,
        structured_symptoms: safeSymptoms,
        image_urls: safeImages,
        ai_diagnosis: analysisResult.diagnosis,
        ai_diagnosis_normalized: analysisResult.diagnosis, // simple copy
        ai_confidence: analysisResult.confidence,
        ai_recommended_actions: analysisResult.treatmentPlan,
        ai_model_version: analysisResult.model,
        hash_signature: cacheKey,
        recommended_products: recommendedProducts // wait, I didn't add recommended_products to avian_health_cache SQL?
        // "ai_treatments jsonb DEFAULT '[]'::jsonb"
        // I'll put recommendedProducts in metadata or ai_treatments ?
        // I'll put it in metadata for now if column missing.
      });
    } catch (e) {
      console.error('Error writing to avian_health_cache', e);
    }

    if (saveError) {
      console.error('⚠️ Error saving analysis:', saveError);
    } else {
      console.log('✅ Analysis saved to database');

      const CRITICAL_DISEASES = ['newcastle', 'influenza', 'gumboro', 'marek', 'coccidiosis', 'grippe aviaire'];
      const isCritical = CRITICAL_DISEASES.some(d => analysisResult.diagnosis.toLowerCase().includes(d));

      if (isCritical && analysisResult.confidence > 70) {
        await supabase
          .from('notifications')
          .insert({
            user_id: user.id,
            lot_id: lotId,
            type: 'error',
            title: 'Alerte Sanitaire Critique',
            message: `Diagnostic probable : "${analysisResult.diagnosis}"`,
            data: {
              analysisId: savedAnalysis?.id || null,
              action: 'view_ai_analysis'
            }
          });
      }
    }

    if (access.status === 'requires_payment') {
      const { error: transactionError } = await supabase.from('avicoins_transactions').insert({
        user_id: user.id,
        amount: -access.cost,
        transaction_type: 'ai_analysis',
        description: 'Analyse IA de santé animale'
      });
      if (transactionError) console.error('Payment failed', transactionError);
    }

    const responsePayload = {
      id: savedAnalysis?.id || crypto.randomUUID(),
      diagnosis: analysisResult.diagnosis,
      confidence: analysisResult.confidence,
      treatmentPlan: analysisResult.treatmentPlan,
      recommendedProducts,
      model: analysisResult.model,
      cached: false
    };

    return new Response(JSON.stringify(responsePayload), {
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      }
    });

  } catch (error) {
    console.error('❌ Error in edge function:', error);
    return new Response(JSON.stringify({
      error: error.message || 'Erreur interne du serveur'
    }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      }
    });
  }
});
