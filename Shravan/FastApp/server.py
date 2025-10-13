from fastapi import FastAPI, UploadFile, File, Request
from fastapi.responses import JSONResponse
from google import genai
from urllib.parse import quote_plus
import pymongo
import speech_recognition as sr
from nltk.stem import WordNetLemmatizer
import json
from fastapi.middleware.cors import CORSMiddleware
import nltk
nltk.download('wordnet')
nltk.download('omw-1.4')

app = FastAPI(title="ISL Gloss Generator API", version="2.0")


# ✅ Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "*",
        "http://localhost:5173",   # Your React app
        "http://127.0.0.1:5173",   # Sometimes needed
    ],
    allow_credentials=True,
    allow_methods=["*"],   # Allow all HTTP methods (POST, GET, etc.)
    allow_headers=["*"],   # Allow all headers
)

# -------------------- 🔑 Gemini & MongoDB Setup --------------------

mongo_username = 'Sushant'
mongo_password = 'Sushant@1'
mongo_database = 'Shraavan'
mongo_collection = 'Frames'
mongo_cluster = 'cluster0.3hfaf.mongodb.net'

genai_client = genai.Client(api_key="AIzaSyBYrPUgOzvbtJHxqGSbN_DhkqUbDW0hheQ")

encoded_password = quote_plus(mongo_password)
mongo_uri = f'mongodb+srv://{mongo_username}:{encoded_password}@{mongo_cluster}/?retryWrites=true&w=majority'

client = pymongo.MongoClient(mongo_uri)
db = client[mongo_database]
collection = db[mongo_collection]

lemmatizer = WordNetLemmatizer()

# Replace this with your real data

data  = ['fifteen', 'yesterday', 'control', 'waste', 'break-in', 'england', 'carrot', 'available', 'attend', 'fall', 'mistake', 'climbup', 'walk across', 'brighton', 'mind', '1month', 'one o clock', 'power', 'paranoid', 'u (1)', 'give-form', 'allah', 'bridge', 'empty', 'asia', 'four (1)', 'help - me', 'dream', 'avoid', 'ix- down', 'budh poornima (1)', 'worse', 'in', 'where', 'all', 'that', 'laugh', 'yourself', 'act', 'have a look', 'yellow', 'chess', 'cricket', 'australia', 'four o clock', 'let me know', 'issues', 'throw', 'argue', 'many', 'provide', 'badminton', 'kanpur', 'himself', 'chemistry', 'advice', 'bird', 'greece', 'mango', 'doctor', 'morning', 'library', 'tight', 'jealous', 'equal', 'out', 'allow', 'i (1)', 'letter', 'cannot', 'research', 'body', 'essay', 'tap', 'every', 'calm-down', 'tub', 'improve', 'hold', 'tippi', 'every year', 'trade-equipment', 'win', 'cancel', 'fourteen', 'angel', 'achakan', 'blue', 'pink', 'church', 'down', 'ticket', 'belgium', 'arrive', 'sorry', 'track', 'difficult', 'enjoy', 'ten (1)', 'thumb-little-finger', 'children', 'why', 'quran', 'with', '2months', 'africa', 'hang', 'old', 'often', 'repeat', 'black', 'own', 'can', 'auditorium', 'sunday', 'all over', 'mother', 'boil', 'eighteen', 'six', 'draw', 'ooty', 'change mind', 'result', 'typewriter', 'two', 'home', 'worst', 'girl', 'person', 'need', 'onion', 'note_money', 'rectangle', 'circle', 'who', 'umbrella', 'hearing', 'SSRN-id3276006', 'know', 'pay - me', 'tiffin box', 'pick', 'a (1)', 'cheque', 'complain', 'nagpur', 'eraser', 'twenty', 'colour', 'bulb', 'sign', 'list', 'water1', 'very', 'him', 'ladder', 'lose', 'our', 'inform us', 'crow', 'hard of hearing', 'search', 'sit and meet', 'four', 'tomato', 'seven o clock', 'circus', 'chase', 'hundred', 'vegetable', 'loss', 'tools', 'short', 'few', 'bhangra', 'cobbler', 'tennis', 'ticket checker', 'twelve', 'yes', 'temperature', 'zero', 'switzerland', 'slow', 'two o clock', 'will', 'big', 'access', 'quiet', 'above', 'good', 'feed', 'hire', 'receive', 'responsible', 'one hundred', 'check', 'regular', 'was', 'kerala', 'sewing machine', 'wipe', 'before', 'jug', 'j', 'work', 'phone you', 'christian', 'lakhnow', 'thirteen', 'ten', 'boat', 'trophy', 'technical', 'stay', 'correct', 'factory', 'eleven o clock', 'four hundred', 'today', 'koli', 'wrong', 'news', 'la', 'volleyball', 'me', 'eight (1)', 'k', 'add', 'bangali', 'email', 'one rupee', 'appear', 'wish', 'understand', 'quarter past', 'area', 'internet', 'kannada', 'decrease', 'engine', 'temple', 'train', 'cauliflower', 'your (2)', 'bend', 'alone', 'half-past', 'bell', 'beak', 'aeroplane', 'tall', 'taste', 'how much', 'dept', 'i', 'friday', 'alive', 'jump', 'day', 'jeep', 'taxi', 'hindi', 'book', 'scotland', 'catch-2', 'clinic', 'thorn', 'science', 'phone me', 'bowl', 'poor you', 'ignore', 'on', 'h', 'class', 'two (1)', 'join', 'arrest', 'write send', 'you', 'there', 'practice', 'closed hand', 'every (1)', 'eid', 'teach me', 'confuse', 'turn left', 'thermometer', 'teacher', 'three', 'vote', 'travel', 'lend', 'these', 'communicate', 'leak', 'l', 'holland', 'black board', 'organise', 'number', 'fly', 'open doors', 'ambulance', 'collect', 'little-finger hand', 'needle', 'whistle', 'examine', 'lorry', 'us', 'do not like', 'across', 'please', 'tv', 'continue', 'offer', 'coolie', 'loud', 'no', 'bring', 'urdu', 'same', 'they', 'six (1)', 'very very difficult', 'z', 'then', 'm', 'desk', 'pound', 'time', 'experience', 'spelling', 'in front of', 'later', 'cinema', 'resting_position', 'bandage', 'understand (1)', 'teeth', 'knowledge', 'west', 'wide', 'divide', 'weaver', 'bogies', 'different', 'x-ray', 'fingerspell', 'bench', 'appointment', 'after', 'can (1)', 'bath', 'o', 'x', 'announce', 'tailor', 'keyboard', 'officer', 'question', 'wheat', 'lock', 'almirah', 'all day', 'ready', 'languages', 'up', 'tamil', 'catch', 'never', 'town', 'two hundred', 'sad', 'cry', 'over', 'understand (not)', 'talk', 'y', 'brush', 'at', 'n', 'them', 'pen', 'get', 'increase', 'key', 'order', 'touch', 'ix -left', 'zebra-crossing', 'seven hundred', 'certificate', 'sixteen', 'cucumber', 'thread', 'tear', 'none', 'quarter to', 'seven (1)', 'begin', 'impossible', 'open', 'education', 'lecturer', 'lead', 'problem', 'c', 'seven', 't', 'or', 'around', 'try', 'next', 'possible', 'break', 'regions', 'tie', 'acting', 'north-pole', 'discuss', 'hindu', 'thumb up', 'nice', 'nine (1)', 'congratulations', 'wash', 'note-book', 'u', 'change back', 'computer', 'always', 'b', 'toward', 'wire', 'eyelash', 'idea', 'bye', 'budh poornima', 'turn', 'half past', 'feel', 'farmer', 'woman', 'their', 'fight', 'compass', 'bat', 'busy', 'about', 'tabla', 'minicom', 'name', 'line', 'more', 'brown', 'afraid', 'water-bottle', 'criticize', 'one (1)', 'nails', 'past', 'far', 'karate', 'cycle', 'w', 'seventeen', 'love', 'cream', 'my', 'carpenter', 'truck', 'bible', 'actress', 'send-me', 'exam', 'vadodara', 'teach', 'one to one', 'laboratory', 'answer', 'form', 'art', 'weigh', 'hun', 'operation', 'open hand', 'eleven', 'maybe', '2-3 finger bent', 'six o clock', 'which', 'v', 'how', 'a', 'chalk', 'r (1)', 'beat', 'borrow', 'hundred (1)', 'write', 'thank you', 'cabbage', 'nineteen', 'eight o clock', 'accept', 'atlast', 'theif', 'encourage', 'monday', 'bad', 'themselves', 'uniform', 'under', 'your (1)', 'teat', 'plan', 'you fill in wipe-off', 'climbdown', 'broom', 'wall-clock', 'interpreter', 'r', 'word', 'put on left', 'white', 'worn(warn)', 'what', 'andhra pradesh', 'we', 'wales', 'nine', 'fill-in', 'audiologist', 'long', 'meet', 's (1)', 'you (1)', 'teach you', 'benefit', 'say', 'night', 'clap', 'vegetables', 'this', 'd', 'escape', 's', 'yourselves', 'go-with-you', 'thirteen (1)', 'classroom', 'christmas', 'boy', 'how are you', 'table', 'send', 'nine o clock', 'red', 'turnip', 'bag', 'thumb', 'rain', 'below', 'english', 'copy', 'gold', 'ourself', 'purple', 'manner', 'forever', 'hers', 'welcome', 'light-house', 'tuesday', 'three o clock', 'live', 'put-on-letter', 'age', 'q', 'five o clock', 'f', 'fat', 'three (1)', 'active', 'close', 'january', 'example', 'father', 'those', 'save', 'june', 'wait', 'come over', 'near', 'g', 'help - you', 'late', 'child', 'beautiful', 'kite', 'marriage', 'jain', 'now', 'thirsty', 'injection', 'leave', 'arrange', 'clerk', 'advise', 'drinking', 'compare', 'accuse', 'accident', 'angry', 'berth', 'yours', 'cement', 'assam', 'well', 'blow', 'fill', 'pot', 'national', 'responsibility', 'ballon', 'tease', 'van', 'thursday', 'actor', 'prayer', 'apple', 'hockey', 'bake', 'when', 'building', 'parts', 'may', 'man', 'weapon', 'know well', 'bent-hand', 'typist', 'doctor1', 'cook', 'weight', 'keep', 'run', 'orange', 'print', 'vomit', 'velvet', 'name (1)', 'leafy-vegetables', 'loss1', 'roof', 'climb', 'agree', 'fail_loser', 'stubborn', 'date', 'click', 'absorb', 'green', 'tomorrow', 'chilly', 'fear', 'enter', 'boxing', 'tablet', 'thermus', 'silver', 'better', 'transport', 'office', 'soft', 'chair', 'germany', 'quote', 'cup', 'pretend', 'read', 'march', 'among', 'want', 'concentrate', 'afternoon', 'educational terms', 'eight', 'britain', 'eight hundred', 'without', 'nurse', 'college', 'any', 'food', 'calculator', 'bullock cart', 'go', 'evening', 'hungry', 'next year', 'six hundred', 'wrestling', 'level', 'screen', 'anything', 'complaint', 'quick', 'water', 'opraise_clap(deaf)', 'forgive', 'less', 'wipe - off', 'tree', 'pay', 'hello', 'between', 'yeah', 'one', 'round-hand', 'money', 'video', 'just a moment', 'remove', 'behind', 'bhagat', 'shake', 'center', 'nine hundred', 'zoo', 'examination', 'communication', 'see', 'cut', 'cloud', 'ten o clock', 'her', 'worry', 'come to you', 'he', 'carrom', 'c-x', 'come', 'develop', 'remind', 'university', 'give-me', 'austria', 'write down', 'reception', 'carry', 'how many', 'twelve clock', 'tighten', 'five', 'count', 'finish', 'phone', 'floor', 'call', 'five (1)', 'electrician', 'hill', 'think', 'five hundred', 'his', 'three hundred', 'clown', 'grey', 'france', 'your', 'delete', 'ugly', 'semi-round hand', 'basketball', 'deaf', 'visit', 'become', 'n-n (norfolk)', 'car', 'educational terms (1)', 'axe', 'litter', 'expensive', 'cover', 'table-tennis', 'together', 'take', 'easy', 'colours', 'america', 'differences', 'bear with it', 'profit', 'crash', 'flood', 'learn', 'lotus', 'electricity', 'eat', 'until', 'autorickshaw', 'best']


ALLOWED_POS = {"NN", "NNS", "NNP", "VB", "VBD", "VBG", "VBN", "VBP", "VBZ", "PRP"}

lemmatizer = WordNetLemmatizer()

AUXILIARIES = {"BE", "HAVE", "DO", "WILL", "SHALL", "WOULD", "SHOULD", "MAY", "MIGHT", "CAN", "COULD"}

# -------------------- 🧠 ISL Gloss Conversion --------------------
def convert_to_isl_gloss_with_gemini(text, data):
    prompt = f"""
    Convert the following English text into Indian Sign Language (ISL) gloss form.
    Use ONLY words from this allowed vocabulary list:
    {data}.
    If a word doesn't exist in the list, replace it with the closest matching concept from the list.
    Proper nouns (like names of people or places) should be fingerspelled (spelled alphabet by alphabet).
    Output only the final ISL gloss as space-separated words.

    Example:
    Input: I will go to school tomorrow with Rahul
    Output: I GO SCHOOL TOMORROW WITH R A H U L

    Now convert this:
    "{text}"
    """
    try:
        response = genai_client.models.generate_content(
            model='gemini-2.5-flash',
            contents=prompt
        )

        gloss_text = response.text.strip().upper()
        gloss_words = []

        for word in gloss_text.split():
            lw = word.lower()
            # ✅ If the word is not in the allowed vocabulary → check if it's a proper noun
            if lw not in data:
                # Proper noun detection: starts with a capital letter in original text
                if any(t for t in text.split() if t.lower() == lw and t[0].isupper()):
                    # Convert to alphabet-by-alphabet (fingerspelling)
                    gloss_words.extend(list(lw))
                    print(f"🔠 Proper noun detected → {word} → {list(lw)}")
                else:
                    # Ignore unknown words not in data and not proper nouns
                    print(f"⚠️ Unknown word skipped: {word}")
            else:
                gloss_words.append(lw)

        print(f"🧠 Gloss text: {gloss_text}")
        print(f"🧩 Final gloss words: {gloss_words}")

        return gloss_text, gloss_words

    except Exception as e:
        print(f"🔥 Gemini error: {e}")
        return "", []

# -------------------- 🎙️ Voice Input Endpoint --------------------
@app.post("/voice-to-keywords/")
async def voice_to_keywords(audio: UploadFile = File(...)):
    recognizer = sr.Recognizer()

    try:
        with sr.AudioFile(audio.file) as source:
            audio_data = recognizer.record(source)
            text = recognizer.recognize_google(audio_data)
            print(f"✅ Recognized speech: {text}")

        gloss_text, gloss_words = convert_to_isl_gloss_with_gemini(text, data)
        if not gloss_words:
            return JSONResponse({"error": "Gemini could not generate valid ISL words."}, status_code=500)

        results = {}
        for word in gloss_words:
            try:
                doc = collection.find_one({"word": word})
                if doc:
                    results[word] = doc["frames"]
                    print(f"📂 Found in DB: {doc['word']}")
                else:
                    print(f"⚠️ Word not found in DB: {word}")
            except Exception as e:
                print(f"🔥 DB error for '{word}': {str(e)}")

        return {
            "success": True,
            "recognized_text": text,
            "Gloss_text": gloss_text,
            "animation_data": results
        }

    except sr.UnknownValueError:
        return JSONResponse({"error": "Could not understand the audio"}, status_code=400)
    except sr.RequestError:
        return JSONResponse({"error": "Speech Recognition service unavailable"}, status_code=500)
    except Exception as e:
        print(f"🔥 Server error: {str(e)}")
        return JSONResponse({"error": f"Server error: {str(e)}"}, status_code=500)


# -------------------- ⌨️ Keyboard Input Endpoint --------------------
@app.post("/keyboard-to-keywords/")
async def keyboard_to_keywords(request: Request):
    try:
        body = await request.json()
        print("📩 Raw body:", body)
        text = body.get("text")

        if not text:
            return JSONResponse({'error': 'No text provided'}, status_code=400)

        gloss_text, gloss_words = convert_to_isl_gloss_with_gemini(text, data)
        print("🧠 Gemini Gloss:", gloss_text)
        print("🧩 Gloss words:", gloss_words)

        if not gloss_words:
            return JSONResponse({'error': 'No valid ISL words generated'}, status_code=500)

        results = {}
        for word in gloss_words:
            try:
                doc = collection.find_one({"word": word})
                if doc:
                    results[word] = doc["frames"]
                    print("📂 Found in DB:", doc["word"])
            except Exception as e:
                print(f"🔥 DB error for '{word}': {str(e)}")

        return {
            "success": True,
            "recognized_text": text,
            "Gloss_text": gloss_text,
            "animation_data": results
        }

    except Exception as e:
        print(f"🔥 Server error: {str(e)}")
        return JSONResponse({'error': f'Server error: {str(e)}'}, status_code=500)


# -------------------- Root --------------------
@app.get("/")
def root():
    return {"message": "🧠 ISL Gloss Generator API running successfully!"}