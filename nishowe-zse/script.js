let questions = [];
let dictionaryUnavailable = false;

    const dictionaryLoadPromise = loadDictionary();

    async function loadDictionary() {
      try {
        const response = await fetch("dictionary.json", { cache: "no-store" });
        if (!response.ok) throw new Error("Dictionary could not be loaded");
        const externalQuestions = await response.json();
        if (!Array.isArray(externalQuestions) || externalQuestions.length === 0) {
          throw new Error("Dictionary is empty");
        }
        externalQuestions.forEach(dedupeQuestionAnswers);
        questions = externalQuestions;
      } catch (error) {
        dictionaryUnavailable = true;
        document.getElementById("start-button").disabled = true;
        document.getElementById("system-status").textContent =
          currentLanguage === "pl" ? "BAZA NIEDOSTĘPNA" : "DICTIONARY UNAVAILABLE";
        console.error("dictionary.json could not be loaded; the game is unavailable.", error);
      }
    }

    const TOTAL_QUESTIONS = 7;
    const ROUND_SECONDS = 25;
    const introView = document.getElementById("intro-view");
    const gameView = document.getElementById("game-view");
    const feedbackView = document.getElementById("feedback-view");
    const finalView = document.getElementById("final-view");
    const answerInput = document.getElementById("answer-input");
    const answerForm = document.getElementById("answer-form");
    const submitButton = document.getElementById("submit-button");
    const timer = document.getElementById("timer");
    const timerValue = document.getElementById("timer-value");
    let roundQuestions = [];
    let roundResults = [];
    let roundIndex = 0;
    let totalScore = 0;
    let timerInterval = null;
    let questionStartedAt = 0;
    let locked = false;
    let pendingSuggestion = null;
    let currentLanguage = localStorage.getItem("nishe-language") || "pl";
    let introExample = null;

    const uiTranslations = {
      pl: {
        systemStatus: "SYSTEM ONLINE",
        eyebrow: "[ gra w szukanie niszy ]",
        title: 'Myśl poza<br><span class="slash">schematem.</span>',
        intro: "Dostajesz kategorię pełną znanych odpowiedzi. Podaj poprawną — rzadsze odpowiedzi dają więcej punktów.",
        start: 'Rozpocznij Kodowanie <span class="arrow">↗</span>',
        rules: '7 LOSOWYCH PYTAŃ <span>·</span> 25 SEKUND NA ODPOWIEDŹ <span>·</span> MAX. 700 PKT',
        round: "RUNDA",
        score: "WYNIK",
        prompt: "ODPOWIEDŹ W JEDNYM HAŚLE",
        answerHint: "Wpisz odpowiedź, która jest poprawna — i jak najmniej oczywista.",
        placeholder: "Wpisz swoją odpowiedź...",
        submit: "ZATWIERDŹ ↵",
        points: "PUNKTACJA:",
        saved: "ODPOWIEDŹ ZAPISANA",
        compiling: "KOMPILOWANIE WYNIKU",
        final: "Dobra robota, koderze.",
        finalCaption: "punktów za znalezienie własnej niszy",
        restart: 'Zagraj ponownie <span class="arrow">↗</span>',
        footer: "TWOJA NISZA CZEKA",
        summary: "Podsumowanie rundy",
        questionReview: "Odpowiedzi dla tej kategorii",
        noAnswer: "Brak odpowiedzi"
      },
      en: {
        systemStatus: "SYSTEM ONLINE",
        eyebrow: "[ niche finding game ]",
        title: 'Think outside<br><span class="slash">the box.</span>',
        intro: "Each category includes familiar answers. Give a correct one — less common answers earn more points.",
        start: 'Start Coding <span class="arrow">↗</span>',
        rules: '7 RANDOM QUESTIONS <span>·</span> 25 SECONDS PER ANSWER <span>·</span> MAX. 700 PTS',
        round: "ROUND",
        score: "SCORE",
        prompt: "ONE-WORD ANSWER",
        answerHint: "Enter a correct answer — and make it as uncommon as possible.",
        placeholder: "Enter your answer...",
        submit: "SUBMIT ↵",
        points: "SCORING:",
        saved: "ANSWER SAVED",
        compiling: "CALCULATING RESULT",
        final: "Good work, coder.",
        finalCaption: "points for finding your niche",
        restart: 'Play again <span class="arrow">↗</span>',
        footer: "YOUR NICHE IS WAITING",
        summary: "Round summary",
        questionReview: "Answers for this category",
        noAnswer: "No answer"
      }
    };

    function setLanguage(language) {
      currentLanguage = language === "en" ? "en" : "pl";
      localStorage.setItem("nishe-language", currentLanguage);
      document.documentElement.lang = currentLanguage;
      const text = uiTranslations[currentLanguage];
      document.getElementById("language-label").textContent = currentLanguage === "pl" ? "EN" : "PL";
      document.getElementById("language-switch").setAttribute(
        "aria-label",
        currentLanguage === "pl" ? "Switch site language to English" : "Zmień język strony na polski"
      );
      document.getElementById("system-status").textContent = dictionaryUnavailable
        ? (currentLanguage === "pl" ? "BAZA NIEDOSTĘPNA" : "DICTIONARY UNAVAILABLE")
        : text.systemStatus;
      document.getElementById("intro-eyebrow").textContent = text.eyebrow;
      document.getElementById("intro-title").innerHTML = text.title;
      document.getElementById("intro-text").textContent = text.intro;
      renderIntroExample();
      document.getElementById("start-button").innerHTML = text.start;
      document.getElementById("rules-text").innerHTML = text.rules;
      document.querySelectorAll(".round-label").forEach((element) => {
        const strong = element.querySelector("strong");
        element.firstChild.textContent = text.round + " ";
        if (strong) element.append(strong);
      });
      document.querySelectorAll(".score-label").forEach((element) => {
        const strong = element.querySelector("strong");
        element.firstChild.textContent = text.score + " ";
        if (strong) element.append(strong);
      });
      answerInput.placeholder = text.placeholder;
      answerInput.setAttribute("aria-label", currentLanguage === "pl" ? "Twoja odpowiedź" : "Your answer");
      submitButton.innerHTML = text.submit;
      document.getElementById("answer-hint").textContent = text.answerHint;
      document.getElementById("points-hint").firstChild.textContent = text.points + " ";
      document.getElementById("final-title").textContent = text.final;
      document.getElementById("final-caption").textContent = text.finalCaption;
      document.getElementById("restart-button").innerHTML = text.restart;
      document.getElementById("footer-text").textContent = "— " + text.footer;
      document.getElementById("summary-title").textContent = text.summary;
      document.getElementById("feature-think").innerHTML = currentLanguage === "pl"
        ? "<strong><b>01</b> / POMYŚL</strong>Masz 25 sekund"
        : "<strong><b>01</b> / THINK</strong>You have 25 seconds";
      document.getElementById("feature-surprise").innerHTML = currentLanguage === "pl"
        ? "<strong><b>02</b> / ZASKOCZ</strong>Znajdź swoją niszę"
        : "<strong><b>02</b> / SURPRISE</strong>Find your niche";
      document.getElementById("feature-score").innerHTML = currentLanguage === "pl"
        ? "<strong><b>03</b> / ZDOBĄDŹ</strong>Do 100 punktów"
        : "<strong><b>03</b> / SCORE</strong>Up to 100 points";
    }

    function renderIntroExample() {
      if (!introExample) return;
      document.getElementById("intro-example-prompt").textContent = "> " +
        (currentLanguage === "pl" ? introExample.question.promptPl : introExample.question.prompt);
      document.getElementById("intro-example-answer").textContent =
        getLocalizedAnswerName(introExample.question, introExample.answer);
      document.getElementById("intro-example-points").textContent =
        introExample.points + (currentLanguage === "pl" ? " pkt" : " pts");
    }

    function chooseIntroExample() {
      const availableQuestions = questions.filter((question) =>
        question.answers.some((entry) => entry.names.length > 0)
      );
      if (availableQuestions.length === 0) {
        throw new Error("No answers are available for the intro example");
      }
      const question = availableQuestions[Math.floor(Math.random() * availableQuestions.length)];
      const answers = question.answers
        .filter((entry) => entry.names.length > 0)
        .flatMap((entry) => entry.names.map((name) => ({ name, points: entry.points })));
      const answer = answers[Math.floor(Math.random() * answers.length)];
      return { question, answer: answer.name, points: answer.points };
    }

    function showView(view) {
      [introView, gameView, feedbackView, finalView].forEach((item) => item.classList.add("hidden"));
      view.classList.remove("hidden");
    }

    function shuffle(items) {
      const copy = items.slice();
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    }

    const RECENT_QUESTION_STORAGE_KEY = "nishe-recent-questions";
    const RECENT_QUESTION_LIMIT = 21;

    function getQuestionFamily(question) {
      const prompt = question.prompt.toLowerCase();
      const families = [
        ["animals", /animal|bird|dinosaur|dog breed|cat breed|horse breed|fish|reptile|amphibian|shark|cetacean|whale|butterfly|beetle|fungus/],
        ["food", /fruit|cheese|coffee|pasta|dish|herb|vegetable|spice|dessert|cocktail|beer style|tea or|cooking|kitchen utensil/],
        ["technology", /programming|markup language|text editor|framework|database|operating system|cybersecurity|network protocol|technology company|computer|javascript|devops|linux|software license|version control|cloud computing|file format|web browser|social network|search engine|mobile app|smartphone|console/],
        ["entertainment", /magazine|video game|film|movie|tv series|comic|cartoon|music|singer|album|dance|actor|actress|author|novel|book genre|poem|art movement|painting technique/],
        ["geography", /city|capital|country|mountain|landmark|river|island|lake|sea or ocean/],
        ["sports", /sport|football club|basketball team|formula 1|sports brand|racket|combat sport/],
        ["transport", /car brand|motorcycle brand|aircraft|ship|train|bicycle brand/],
        ["brands", /fashion brand|watch brand|shoe brand/],
        ["science", /planet|constellation|gemstone|chemical element|star|galaxy|academic discipline|invention|weather phenomenon|tree|natural language|currency|body part/],
        ["culture", /painter|greek god|mythological|profession|historical period|religion|school subject|public holiday/]
      ];
      const family = families.find(([, pattern]) => pattern.test(prompt));
      return family ? family[0] : "other";
    }

    function getRecentQuestionPrompts() {
      try {
        const saved = JSON.parse(localStorage.getItem(RECENT_QUESTION_STORAGE_KEY) || "[]");
        return Array.isArray(saved) ? saved.filter((prompt) => typeof prompt === "string") : [];
      } catch {
        return [];
      }
    }

    function chooseRoundQuestions() {
      const recentPrompts = getRecentQuestionPrompts();
      const unseen = questions.filter((question) => !recentPrompts.includes(question.prompt));
      const candidates = shuffle(unseen.length >= TOTAL_QUESTIONS ? unseen : questions);
      const grouped = new Map();
      candidates.forEach((question) => {
        const family = getQuestionFamily(question);
        if (!grouped.has(family)) grouped.set(family, []);
        grouped.get(family).push(question);
      });

      const round = [];
      const familyOrder = shuffle([...grouped.keys()]);
      familyOrder.forEach((family) => {
        if (round.length >= TOTAL_QUESTIONS) return;
        const question = grouped.get(family).shift();
        if (question) round.push(question);
      });
      if (round.length < TOTAL_QUESTIONS) {
        const selected = new Set(round.map((question) => question.prompt));
        for (const question of candidates) {
          if (round.length >= TOTAL_QUESTIONS) break;
          if (!selected.has(question.prompt)) {
            selected.add(question.prompt);
            round.push(question);
          }
        }
      }

      const updatedHistory = recentPrompts
        .concat(round.map((question) => question.prompt))
        .slice(-RECENT_QUESTION_LIMIT);
      localStorage.setItem(RECENT_QUESTION_STORAGE_KEY, JSON.stringify(updatedHistory));
      return round;
    }

    function formatScore(score) {
      return String(score).padStart(3, "0");
    }

    async function startGame() {
      await dictionaryLoadPromise;
      if (questions.length === 0) return;
      clearInterval(timerInterval);
      roundQuestions = chooseRoundQuestions();
      roundIndex = 0;
      roundResults = [];
      totalScore = 0;
      document.getElementById("current-score").textContent = formatScore(totalScore);
      showView(gameView);
      showQuestion();
    }

    function showQuestion() {
      locked = false;
      const question = roundQuestions[roundIndex];
      document.getElementById("round-count").textContent = String(roundIndex + 1).padStart(2, "0") + " / 07";
      document.getElementById("question-number").textContent = "#" + String(roundIndex + 1).padStart(2, "0");
      document.getElementById("question-text").textContent =
        currentLanguage === "pl" ? question.promptPl : question.prompt;
      document.getElementById("current-score").textContent = formatScore(totalScore);
      document.getElementById("progress-fill").style.width = (roundIndex / TOTAL_QUESTIONS * 100) + "%";
      answerInput.value = "";
      answerInput.disabled = false;
      submitButton.disabled = false;
      hideAnswerSuggestion();
      document.getElementById("answer-hint").textContent =
        currentLanguage === "pl"
          ? "Wpisz odpowiedź, która jest poprawna — i jak najmniej oczywista."
          : "Enter a correct answer — and make it as uncommon as possible.";
      timer.classList.remove("urgent");
      answerInput.focus({ preventScroll: true });
      startTimer();
    }

    function startTimer() {
      clearInterval(timerInterval);
      questionStartedAt = Date.now();
      const update = () => {
        const remaining = Math.max(0, ROUND_SECONDS - (Date.now() - questionStartedAt) / 1000);
        const displayed = Math.ceil(remaining);
        timerValue.textContent = String(displayed);
        timer.style.setProperty("--remaining", (remaining / ROUND_SECONDS * 100) + "%");
        timer.setAttribute(
          "aria-label",
          currentLanguage === "pl"
            ? "Pozostało " + displayed + " sekund"
            : displayed + " seconds remaining"
        );
        timer.classList.toggle("urgent", remaining <= 7);
        if (remaining <= 0) submitAnswer(true);
      };
      update();
      timerInterval = setInterval(update, 100);
    }

    function normalize(text) {
      return text.toLocaleLowerCase("en").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l")
        .replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/\s+/g, " ");
    }

    function getPolishAliases(entry, name) {
      return entry.polishNames && Array.isArray(entry.polishNames[name])
        ? entry.polishNames[name]
        : [];
    }

    function getSynonyms(entry, name) {
      return entry.synonyms && Array.isArray(entry.synonyms[name])
        ? entry.synonyms[name]
        : [];
    }

    function getAnswerVariants(entry, name) {
      return [name].concat(getPolishAliases(entry, name), getSynonyms(entry, name));
    }

    function getLocalizedAnswerName(question, name) {
      for (const entry of question.answers) {
        for (const primaryName of entry.names) {
          if (primaryName === name || getSynonyms(entry, primaryName).includes(name)) {
            const aliases = getPolishAliases(entry, primaryName);
            if (currentLanguage === "pl" && aliases.length > 0) return aliases[0];
            return name;
          }
        }
      }
      return name;
    }

    function findMatchingAnswerEntry(question, submitted) {
      const normalizedSubmitted = normalize(submitted);
      return question.answers.find((entry) =>
        entry.names.some((name) =>
          getAnswerVariants(entry, name).some((variant) => normalize(variant) === normalizedSubmitted)
        )
      );
    }

    function dedupeQuestionAnswers(question) {
      const primaryNames = new Set();
      question.answers.forEach((entry) => {
        entry.names = entry.names.filter((name) => {
          const normalized = normalize(name);
          if (!normalized || primaryNames.has(normalized)) return false;
          primaryNames.add(normalized);
          return true;
        });
      });

      const seenAliases = new Set();
      question.answers.forEach((entry) => {
        const source = entry.polishNames || {};
        const sourceSynonyms = entry.synonyms || {};
        const polishNames = {};
        const synonyms = {};
        entry.names.forEach((name) => {
          const aliases = Array.isArray(source[name]) ? source[name] : [];
          const uniqueAliases = aliases.filter((alias) => {
            const normalized = normalize(alias);
            if (!normalized || alias === name ||
                (normalized !== normalize(name) && primaryNames.has(normalized)) ||
                seenAliases.has(normalized)) return false;
            seenAliases.add(normalized);
            return true;
          });
          if (uniqueAliases.length > 0) polishNames[name] = uniqueAliases;

          const variants = Array.isArray(sourceSynonyms[name]) ? sourceSynonyms[name] : [];
          const uniqueVariants = variants.filter((variant) => {
            const normalized = normalize(variant);
            if (!normalized || variant === name ||
                primaryNames.has(normalized) || seenAliases.has(normalized)) return false;
            seenAliases.add(normalized);
            return true;
          });
          if (uniqueVariants.length > 0) synonyms[name] = uniqueVariants;
        });
        if (Object.keys(polishNames).length > 0) entry.polishNames = polishNames;
        else delete entry.polishNames;
        if (Object.keys(synonyms).length > 0) entry.synonyms = synonyms;
        else delete entry.synonyms;
      });
    }

    function levenshteinDistance(left, right) {
      const previous = Array.from({ length: right.length + 1 }, (_, index) => index);
      for (let leftIndex = 1; leftIndex <= left.length; leftIndex++) {
        const current = [leftIndex];
        for (let rightIndex = 1; rightIndex <= right.length; rightIndex++) {
          current[rightIndex] = Math.min(
            current[rightIndex - 1] + 1,
            previous[rightIndex] + 1,
            previous[rightIndex - 1] + (left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1)
          );
        }
        for (let index = 0; index < previous.length; index++) previous[index] = current[index];
      }
      return previous[right.length];
    }

    function hideAnswerSuggestion() {
      pendingSuggestion = null;
      document.getElementById("answer-suggestion").classList.add("hidden");
    }

    function showAnswerSuggestion(answer) {
      pendingSuggestion = answer.name;
      const suggestion = document.getElementById("answer-suggestion");
      const text = document.getElementById("suggestion-text");
      text.innerHTML = currentLanguage === "pl"
        ? "Czy chodziło Ci o <strong>" + escapeHtml(answer.name) + "</strong>? <small>(" + Math.round(answer.similarity * 100) + "% podobieństwa)</small>"
        : "Did you mean <strong>" + escapeHtml(answer.name) + "</strong>? <small>(" + Math.round(answer.similarity * 100) + "% match)</small>";
      suggestion.classList.remove("hidden");
      document.getElementById("accept-suggestion").textContent = currentLanguage === "pl" ? "Tak" : "Yes";
      document.getElementById("reject-suggestion").textContent = currentLanguage === "pl" ? "Nie" : "No";
    }

    function escapeHtml(value) {
      return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#039;"
      })[character]);
    }

    function flashUnknownAnswer() {
      const card = document.querySelector(".question-card");
      card.classList.remove("shake");
      void card.offsetWidth;
      card.classList.add("shake");
      answerInput.value = "";
      answerInput.focus();
      setTimeout(() => card.classList.remove("shake"), 500);
    }

    function findClosestAnswer(question, submitted) {
      if (!submitted) return null;
      const normalizedSubmitted = normalize(submitted);
      let closest = null;
      let closestDistance = Infinity;

      question.answers.forEach((entry) => {
        entry.names.forEach((name) => {
          getAnswerVariants(entry, name).forEach((variant) => {
            const candidate = normalize(variant);
            if (!candidate) return;
            const distance = levenshteinDistance(normalizedSubmitted, candidate);
            if (distance < closestDistance) {
              closestDistance = distance;
              closest = variant;
            }
          });
        });
      });

      if (!closest) return null;
      const longestLength = Math.max(normalizedSubmitted.length, normalize(closest).length);
      if (longestLength === 0) return null;
      const similarity = 1 - closestDistance / longestLength;
      return similarity >= 0.6 ? { name: closest, similarity } : null;
    }

    function submitAnswer(timedOut) {
      if (locked) return;
      let submitted = answerInput.value.trim();
      if (!timedOut && !submitted) {
        answerInput.focus();
        return;
      }

      const question = roundQuestions[roundIndex];
      let matched = findMatchingAnswerEntry(question, submitted);

      if (timedOut && submitted && !matched) {
        const closestAnswer = findClosestAnswer(question, submitted);
        if (closestAnswer) {
          submitted = closestAnswer.name;
          answerInput.value = submitted;
          matched = findMatchingAnswerEntry(question, submitted);
        }
      }

      if (matched || timedOut) {
        locked = true;
        clearInterval(timerInterval);
        answerInput.disabled = true;
        submitButton.disabled = true;
        const points = matched ? matched.points : 0;
        totalScore += points;
        roundResults.push({ question, answer: submitted, points });
        showFeedback(points, matched, timedOut, submitted, question, null);
        return;
      }

      const closestAnswer = findClosestAnswer(question, submitted);
      if (closestAnswer) {
        showAnswerSuggestion(closestAnswer);
        document.getElementById("answer-hint").textContent =
          currentLanguage === "pl"
            ? "Potwierdź lub odrzuć propozycję poprawnej odpowiedzi."
            : "Confirm or reject the suggested answer.";
        answerInput.select();
        answerInput.focus();
        return;
      }

      document.getElementById("answer-hint").textContent =
        currentLanguage === "pl"
          ? "Ta odpowiedź nie ma w bazie. Spróbuj ponownie — czas nadal biegnie."
          : "This answer is not in the database. Try again — the timer is still running.";
      hideAnswerSuggestion();
      flashUnknownAnswer();
    }

    function showFeedback(points, matched, timedOut, submitted, question, closestAnswer) {
      showView(feedbackView);
      const pointsElement = document.getElementById("feedback-points");
      const statusElement = document.getElementById("feedback-status");
      pointsElement.textContent = "+" + points;
      pointsElement.classList.toggle("zero", points === 0);
      document.getElementById("feedback-round").textContent = String(roundIndex + 1).padStart(2, "0") + " / 07";
      document.getElementById("feedback-total").textContent = formatScore(totalScore);
      document.getElementById("feedback-progress").style.width = ((roundIndex + 1) / TOTAL_QUESTIONS * 100) + "%";
      document.getElementById("feedback-kicker").textContent = timedOut
        ? (currentLanguage === "pl" ? "CZAS MINĄŁ" : "TIME IS UP")
        : (matched
          ? (currentLanguage === "pl" ? "ODPOWIEDŹ ZAPISANA" : "ANSWER SAVED")
          : (currentLanguage === "pl" ? "ODPOWIEDŹ POZA BAZĄ" : "ANSWER OUTSIDE THE DATABASE"));
      document.getElementById("feedback-caption").textContent = matched
        ? (currentLanguage === "pl"
          ? (points === 100 ? "Legenda niszy. Mało kto by na to wpadł." : points === 10 ? "Klasyk. Każdy zna tę odpowiedź." : "Dobra odpowiedź — znalazłeś swoją niszę.")
          : (points === 100 ? "Niche legend. Few people would think of that." : points === 10 ? "A classic. Everyone knows this answer." : "Good answer — you found your niche."))
        : timedOut
          ? (currentLanguage === "pl" ? "Następnym razem zdążysz." : "You will make it next time.")
          : closestAnswer
            ? (currentLanguage === "pl" ? "Sprawdź pisownię — najbliższa odpowiedź znajduje się poniżej." : "Check the spelling — the closest answer is shown below.")
            : (currentLanguage === "pl" ? "Ta odpowiedź nie znalazła się w bazie." : "This answer was not found in the database.");
      document.getElementById("feedback-answer").textContent = matched
        ? (currentLanguage === "pl" ? "Twoja odpowiedź: " : "Your answer: ") + submitted
        : closestAnswer
          ? (currentLanguage === "pl" ? "Czy chodziło Ci o: " : "Did you mean: ") + closestAnswer
          : (currentLanguage === "pl" ? "Poprawna odpowiedź: " : "Correct answer: ") +
            getLocalizedAnswerName(
              question,
              question.answers.find((entry) => entry.points === 10).names[0]
            );
      statusElement.textContent = currentLanguage === "pl" ? "KOMPILOWANIE WYNIKU" : "CALCULATING RESULT";
      statusElement.classList.remove("done");

      setTimeout(() => {
        statusElement.textContent = roundIndex + 1 === TOTAL_QUESTIONS
          ? (currentLanguage === "pl" ? "RUNDA ZAKOŃCZONA" : "ROUND COMPLETE")
          : (currentLanguage === "pl" ? "ŁADOWANIE KOLEJNEGO PROMPTU" : "LOADING NEXT PROMPT");
        statusElement.classList.add("done");
        setTimeout(() => {
          roundIndex += 1;
          if (roundIndex >= TOTAL_QUESTIONS) finishGame();
          else {
            showView(gameView);
            showQuestion();
          }
        }, 650);
      }, 900);
    }

    function finishGame() {
      showView(finalView);
      document.getElementById("final-score").textContent = formatScore(totalScore);
      document.getElementById("final-detail").textContent = currentLanguage === "pl"
        ? "7 PYTAŃ  /  MAKSYMALNIE 700 PKT  /  " + totalScore + " PKT ZDOBYTYCH"
        : "7 QUESTIONS  /  MAX. 700 PTS  /  " + totalScore + " PTS SCORED";
      renderRoundSummary();
    }

    const pointRanks = [
      { points: 100, label: "Bóg Programowania" },
      { points: 85, label: "Hacker" },
      { points: 60, label: "Full Dev" },
      { points: 30, label: "BackEnd Dev" },
      { points: 15, label: "FrontEnd Dev" },
      { points: 10, label: "Normik" }
    ];

    function renderRoundSummary() {
      const summary = document.getElementById("round-summary");
      summary.replaceChildren();
      roundResults.forEach((result, index) => {
        const row = document.createElement("li");
        const prompt = currentLanguage === "pl" ? result.question.promptPl : result.question.prompt;
        const answer = result.answer || uiTranslations[currentLanguage].noAnswer;
        const rank = pointRanks.find((item) => item.points === result.points);
        const pointSuffix = currentLanguage === "pl" ? " pkt" : " pts";
        const resultText = document.createElement("p");
        resultText.textContent = String(index + 1).padStart(2, "0") + ". " + prompt + " — " + answer + " — " +
          result.points + pointSuffix + (rank ? " · " + rank.label : "");
        row.append(resultText, createQuestionAnswerReview(result.question));
        summary.append(row);
      });
    }

    function createQuestionAnswerReview(question) {
      const review = document.createElement("details");
      review.className = "answer-review";
      const title = document.createElement("summary");
      title.textContent = uiTranslations[currentLanguage].questionReview;
      review.append(title);
      pointRanks.forEach((rank) => {
        const answers = question.answers
          .filter((entry) => entry.points === rank.points)
          .flatMap((entry) => entry.names.flatMap((name) => [
            { name, aliases: getPolishAliases(entry, name) },
            ...getPolishAliases(entry, name).map((alias) => ({
              name: alias,
              aliases: [],
              synonymousWith: name
            })),
            ...getSynonyms(entry, name).map((synonym) => ({
              name: synonym,
              aliases: [],
              synonymousWith: name
            }))
          ]));
        if (answers.length === 0) return;

        const tier = document.createElement("details");
        tier.className = "review-tier";
        const tierTitle = document.createElement("summary");
        const uniqueAnswers = [...new Map(answers
          .map((answer) => [normalize(answer.name), answer])).values()];
        tierTitle.textContent = rank.label + " · " + rank.points +
          (currentLanguage === "pl" ? " pkt · " : " pts · ") + uniqueAnswers.length;
        const list = document.createElement("ul");
        uniqueAnswers
          .sort((left, right) => left.name.localeCompare(right.name, currentLanguage))
          .forEach((answerData) => {
            const listItem = document.createElement("li");
            const polishName = currentLanguage === "pl" ? answerData.aliases[0] : null;
            const localizedName = polishName
              ? polishName + " (" + answerData.name + ")"
              : answerData.name;
            listItem.textContent = answerData.synonymousWith
              ? localizedName + " (" + answerData.synonymousWith + ")"
              : localizedName;
            list.append(listItem);
          });
        tier.append(tierTitle, list);
        review.append(tier);
      });
      return review;
    }

    document.getElementById("start-button").addEventListener("click", startGame);
    document.getElementById("restart-button").addEventListener("click", startGame);
    document.getElementById("language-switch").addEventListener("click", () => {
      setLanguage(currentLanguage === "pl" ? "en" : "pl");
      if (!gameView.classList.contains("hidden") && roundQuestions[roundIndex]) {
        document.getElementById("question-text").textContent =
          currentLanguage === "pl" ? roundQuestions[roundIndex].promptPl : roundQuestions[roundIndex].prompt;
      }
      if (!finalView.classList.contains("hidden")) {
        renderRoundSummary();
      }
    });
    document.getElementById("accept-suggestion").addEventListener("click", () => {
      if (!pendingSuggestion) return;
      answerInput.value = pendingSuggestion;
      hideAnswerSuggestion();
      submitAnswer(false);
    });
    document.getElementById("reject-suggestion").addEventListener("click", () => {
      hideAnswerSuggestion();
      document.getElementById("answer-hint").textContent =
        currentLanguage === "pl"
          ? "Sprawdź literówki i spróbuj ponownie."
          : "Check the spelling and try again.";
      answerInput.select();
      answerInput.focus();
    });
    answerInput.addEventListener("input", () => {
      if (!document.getElementById("answer-suggestion").classList.contains("hidden")) {
        hideAnswerSuggestion();
        document.getElementById("answer-hint").textContent =
          currentLanguage === "pl"
            ? "Wpisz odpowiedź, która jest poprawna — i jak najmniej oczywista."
            : "Enter a correct answer — and make it as uncommon as possible.";
      }
    });
    answerForm.addEventListener("submit", (event) => {
      event.preventDefault();
      submitAnswer(false);
    });
    setLanguage(currentLanguage);
    dictionaryLoadPromise.then(() => {
      if (questions.length === 0) return;
      introExample = chooseIntroExample();
      renderIntroExample();
    });
