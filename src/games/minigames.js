/**
 * =============================================================================
 *  Mini Game Manager
 *  Complete mini-games system with guessing, trivia, math, word, and reaction games
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class MiniGameManager {
  constructor() {
    this.activeGames = new Map(); // gameId -> game session
    this.gameTypes = new Map(); // gameType -> game configuration
    this.questions = new Map(); // category -> questions pool
    this.gameStats = new Map(); // gameType -> statistics
    this.config = {
      enabled: true,
      maxActiveGames: 100,
      gameTimeout: 300000, // 5 minutes
      answerTimeout: 30000, // 30 seconds
      minPlayers: 1,
      maxPlayers: 10,
      rewardMultiplier: 1.0
    };
  }

  /**
   * Initialize mini game manager
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load active games
      await this.loadActiveGames();
      
      // Load questions
      await this.loadQuestions();
      
      // Load game statistics
      await this.loadGameStats();
      
      // Setup game types
      this.setupGameTypes();
      
      // Setup default questions
      this.setupDefaultQuestions();
      
      // Setup game intervals
      this.setupGameIntervals();
      
      logger.info('Mini game manager initialized');
    } catch (error) {
      logger.error('Failed to initialize mini game manager:', error);
      throw error;
    }
  }

  /**
   * Load game configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('minigame_manager_config', {
        enabled: true,
        maxActiveGames: 100,
        gameTimeout: 300000,
        answerTimeout: 30000,
        minPlayers: 1,
        maxPlayers: 10,
        rewardMultiplier: 1.0,
        features: {
          guessing: true,
          trivia: true,
          math: true,
          word: true,
          reaction: true,
          memory: true,
          puzzle: true
        },
        games: {
          numberGuessing: true,
          wordGuessing: true,
          triviaQuiz: true,
          mathChallenge: true,
          wordScramble: true,
          reactionTest: true,
          memoryGame: true,
          riddle: true
        },
        difficulties: {
          easy: { timeBonus: 1.0, scoreMultiplier: 1.0 },
          normal: { timeBonus: 1.5, scoreMultiplier: 1.5 },
          hard: { timeBonus: 2.0, scoreMultiplier: 2.0 },
          expert: { timeBonus: 3.0, scoreMultiplier: 3.0 }
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Mini game manager configuration loaded');
    } catch (error) {
      logger.error('Error loading mini game manager configuration:', error);
    }
  }

  /**
   * Load active games
   */
  async loadActiveGames() {
    try {
      const jsonStore = getService('jsonStore');
      const activeGames = await jsonStore.read('active_minigames', {});
      
      for (const [gameId, gameData] of Object.entries(activeGames)) {
        // Clean up expired games
        if (Date.now() - gameData.startTime < this.config.gameTimeout) {
          this.activeGames.set(gameId, gameData);
        }
      }
      
      logger.debug(`Loaded ${this.activeGames.size} active mini-games`);
    } catch (error) {
      logger.error('Error loading active games:', error);
    }
  }

  /**
   * Load questions
   */
  async loadQuestions() {
    try {
      const jsonStore = getService('jsonStore');
      const questions = await jsonStore.read('minigame_questions', {});
      
      for (const [category, questionData] of Object.entries(questions)) {
        this.questions.set(category, questionData);
      }
      
      logger.debug(`Loaded questions for ${this.questions.size} categories`);
    } catch (error) {
      logger.error('Error loading questions:', error);
    }
  }

  /**
   * Load game statistics
   */
  async loadGameStats() {
    try {
      const jsonStore = getService('jsonStore');
      const gameStats = await jsonStore.read('minigame_statistics', {});
      
      for (const [gameType, statsData] of Object.entries(gameStats)) {
        this.gameStats.set(gameType, statsData);
      }
      
      logger.debug(`Loaded statistics for ${this.gameStats.size} game types`);
    } catch (error) {
      logger.error('Error loading game statistics:', error);
    }
  }

  /**
   * Setup game types
   */
  setupGameTypes() {
    // Number Guessing Game
    this.addGameType('number_guessing', {
      name: 'Number Guessing',
      description: 'Guess the secret number',
      category: 'guessing',
      minPlayers: 1,
      maxPlayers: 1,
      timeLimit: 60000, // 1 minute
      difficulty: 'easy',
      handler: this.handleNumberGuessing.bind(this)
    });

    // Word Guessing Game
    this.addGameType('word_guessing', {
      name: 'Word Guessing',
      description: 'Guess the hidden word',
      category: 'guessing',
      minPlayers: 1,
      maxPlayers: 10,
      timeLimit: 120000, // 2 minutes
      difficulty: 'normal',
      handler: this.handleWordGuessing.bind(this)
    });

    // Trivia Quiz Game
    this.addGameType('trivia_quiz', {
      name: 'Trivia Quiz',
      description: 'Answer trivia questions',
      category: 'trivia',
      minPlayers: 1,
      maxPlayers: 20,
      timeLimit: 180000, // 3 minutes
      difficulty: 'normal',
      handler: this.handleTriviaQuiz.bind(this)
    });

    // Math Challenge Game
    this.addGameType('math_challenge', {
      name: 'Math Challenge',
      description: 'Solve math problems',
      category: 'math',
      minPlayers: 1,
      maxPlayers: 1,
      timeLimit: 60000, // 1 minute
      difficulty: 'normal',
      handler: this.handleMathChallenge.bind(this)
    });

    // Word Scramble Game
    this.addGameType('word_scramble', {
      name: 'Word Scramble',
      description: 'Unscramble the words',
      category: 'word',
      minPlayers: 1,
      maxPlayers: 10,
      timeLimit: 90000, // 1.5 minutes
      difficulty: 'normal',
      handler: this.handleWordScramble.bind(this)
    });

    // Reaction Test Game
    this.addGameType('reaction_test', {
      name: 'Reaction Test',
      description: 'Test your reaction time',
      category: 'reaction',
      minPlayers: 1,
      maxPlayers: 10,
      timeLimit: 30000, // 30 seconds
      difficulty: 'easy',
      handler: this.handleReactionTest.bind(this)
    });

    // Memory Game
    this.addGameType('memory_game', {
      name: 'Memory Game',
      description: 'Test your memory',
      category: 'memory',
      minPlayers: 1,
      maxPlayers: 1,
      timeLimit: 120000, // 2 minutes
      difficulty: 'normal',
      handler: this.handleMemoryGame.bind(this)
    });

    // Riddle Game
    this.addGameType('riddle', {
      name: 'Riddle',
      description: 'Solve challenging riddles',
      category: 'word',
      minPlayers: 1,
      maxPlayers: 10,
      timeLimit: 180000, // 3 minutes
      difficulty: 'hard',
      handler: this.handleRiddle.bind(this)
    });

    logger.debug('Setup game types');
  }

  /**
   * Setup default questions
   */
  setupDefaultQuestions() {
    // Trivia questions
    this.addQuestions('trivia', [
      {
        question: 'What is the capital of France?',
        options: ['London', 'Berlin', 'Paris', 'Madrid'],
        correct: 2,
        difficulty: 'easy',
        category: 'geography'
      },
      {
        question: 'What is 2 + 2?',
        options: ['3', '4', '5', '6'],
        correct: 1,
        difficulty: 'easy',
        category: 'math'
      },
      {
        question: 'Who painted the Mona Lisa?',
        options: ['Van Gogh', 'Picasso', 'Da Vinci', 'Rembrandt'],
        correct: 2,
        difficulty: 'normal',
        category: 'art'
      },
      {
        question: 'What is the largest planet in our solar system?',
        options: ['Earth', 'Mars', 'Jupiter', 'Saturn'],
        correct: 2,
        difficulty: 'normal',
        category: 'science'
      },
      {
        question: 'In which year did World War II end?',
        options: ['1943', '1944', '1945', '1946'],
        correct: 2,
        difficulty: 'hard',
        category: 'history'
      }
    ]);

    // Math problems
    this.addQuestions('math', [
      {
        question: 'What is 15 × 8?',
        answer: 120,
        difficulty: 'easy'
      },
      {
        question: 'What is 144 ÷ 12?',
        answer: 12,
        difficulty: 'easy'
      },
      {
        question: 'What is 25% of 200?',
        answer: 50,
        difficulty: 'normal'
      },
      {
        question: 'What is the square root of 169?',
        answer: 13,
        difficulty: 'normal'
      },
      {
        question: 'What is 7³ (7 cubed)?',
        answer: 343,
        difficulty: 'hard'
      },
      {
        question: 'What is the factorial of 5 (5!)?',
        answer: 120,
        difficulty: 'hard'
      }
    ]);

    // Words for word games
    this.addQuestions('words', [
      'discord', 'gaming', 'leaderboard', 'achievement', 'quest', 'coin', 'level', 'rank', 'score', 'win',
      'bot', 'server', 'channel', 'message', 'emoji', 'reaction', 'voice', 'music', 'play', 'fun',
      'community', 'friend', 'team', 'guild', 'member', 'admin', 'moderator', 'helper', 'hero'
    ]);

    // Riddles
    this.addQuestions('riddles', [
      {
        question: 'I speak without a mouth and hear without ears. I have no body, but come alive with wind. What am I?',
        answer: 'echo',
        difficulty: 'normal'
      },
      {
        question: 'The more you take, the more you leave behind. What am I?',
        answer: 'footsteps',
        difficulty: 'normal'
      },
      {
        question: 'I have cities, but no houses live there. I have mountains, but no trees. I have water, but no fish. What am I?',
        answer: 'map',
        difficulty: 'hard'
      },
      {
        question: 'What can travel around the world while staying in a corner?',
        answer: 'stamp',
        difficulty: 'hard'
      }
    ]);

    logger.debug('Setup default questions');
  }

  /**
   * Setup game intervals
   */
  setupGameIntervals() {
    // Clean up expired games
    setInterval(() => {
      this.cleanupExpiredGames();
    }, 60000); // Every minute

    // Save game statistics
    setInterval(() => {
      this.saveGameStats();
    }, 300000); // Every 5 minutes
  }

  /**
   * Add game type
   * @param {string} gameType - Game type ID
   * @param {object} gameConfig - Game configuration
   */
  addGameType(gameType, gameConfig) {
    try {
      const gameData = {
        id: gameType,
        name: gameConfig.name,
        description: gameConfig.description,
        category: gameConfig.category,
        minPlayers: gameConfig.minPlayers,
        maxPlayers: gameConfig.maxPlayers,
        timeLimit: gameConfig.timeLimit,
        difficulty: gameConfig.difficulty,
        handler: gameConfig.handler,
        created: Date.now,
        active: true
      };

      this.gameTypes.set(gameType, gameData);
      logger.info(`Added game type: ${gameType}`);

    } catch (error) {
      logger.error('Error adding game type:', error);
    }
  }

  /**
   * Add questions
   * @param {string} category - Question category
   * @param {Array} questions - Questions array
   */
  addQuestions(category, questions) {
    try {
      this.questions.set(category, questions);
      logger.info(`Added ${questions.length} questions to category: ${category}`);
    } catch (error) {
      logger.error('Error adding questions:', error);
    }
  }

  /**
   * Start game
   * @param {string} gameType - Game type
   * @param {string} channelId - Channel ID
   * @param {string} userId - User ID who started the game
   * @param {object} options - Game options
   * @returns {object} Start result
   */
  async startGame(gameType, channelId, userId, options = {}) {
    try {
      const gameConfig = this.gameTypes.get(gameType);
      
      if (!gameConfig) {
        return { success: false, error: 'Game type not found' };
      }

      if (!gameConfig.active) {
        return { success: false, error: 'Game type not active' };
      }

      if (this.activeGames.size >= this.config.maxActiveGames) {
        return { success: false, error: 'Maximum active games reached' };
      }

      // Check if game already exists in channel
      const existingGame = Array.from(this.activeGames.values())
        .find(game => game.channelId === channelId && game.state === 'active');
      
      if (existingGame) {
        return { success: false, error: 'Game already active in channel' };
      }

      // Create game session
      const gameId = this.generateGameId();
      const game = {
        id: gameId,
        type: gameType,
        channelId,
        hostId: userId,
        players: new Map(),
        state: 'waiting',
        startTime: Date.now,
        endTime: null,
        options: {
          difficulty: options.difficulty || gameConfig.difficulty,
          maxPlayers: options.maxPlayers || gameConfig.maxPlayers,
          ...options
        },
        data: {},
        results: {}
      };

      // Add host as first player
      game.players.set(userId, {
        userId,
        joinedAt: Date.now,
        score: 0,
        answers: [],
        correct: 0,
        reactionTime: []
      });

      // Initialize game data
      await gameConfig.handler(game, 'initialize');

      this.activeGames.set(gameId, game);

      logger.info(`Started game ${gameId} (${gameType}) in channel ${channelId}`);
      return { success: true, gameId, game };

    } catch (error) {
      logger.error('Error starting game:', error);
      return { success: false, error: 'Failed to start game' };
    }
  }

  /**
   * Join game
   * @param {string} gameId - Game ID
   * @param {string} userId - User ID
   * @returns {object} Join result
   */
  async joinGame(gameId, userId) {
    try {
      const game = this.activeGames.get(gameId);
      
      if (!game) {
        return { success: false, error: 'Game not found' };
      }

      if (game.state !== 'waiting') {
        return { success: false, error: 'Game not accepting players' };
      }

      if (game.players.has(userId)) {
        return { success: false, error: 'Already in game' };
      }

      if (game.players.size >= game.options.maxPlayers) {
        return { success: false, error: 'Game full' };
      }

      // Add player
      game.players.set(userId, {
        userId,
        joinedAt: Date.now,
        score: 0,
        answers: [],
        correct: 0,
        reactionTime: []
      });

      logger.info(`User ${userId} joined game ${gameId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error joining game:', error);
      return { success: false, error: 'Failed to join game' };
    }
  }

  /**
   * Submit answer
   * @param {string} gameId - Game ID
   * @param {string} userId - User ID
   * @param {any} answer - User answer
   * @returns {object} Submit result
   */
  async submitAnswer(gameId, userId, answer) {
    try {
      const game = this.activeGames.get(gameId);
      
      if (!game) {
        return { success: false, error: 'Game not found' };
      }

      if (game.state !== 'active') {
        return { success: false, error: 'Game not active' };
      }

      const player = game.players.get(userId);
      if (!player) {
        return { success: false, error: 'Not in game' };
      }

      const gameConfig = this.gameTypes.get(game.type);
      if (!gameConfig) {
        return { success: false, error: 'Game configuration not found' };
      }

      // Handle answer submission
      const result = await gameConfig.handler(game, 'answer', { userId, answer, player });
      
      logger.info(`User ${userId} submitted answer to game ${gameId}: ${answer}`);
      return result;

    } catch (error) {
      logger.error('Error submitting answer:', error);
      return { success: false, error: 'Failed to submit answer' };
    }
  }

  /**
   * End game
   * @param {string} gameId - Game ID
   * @param {string} reason - End reason
   * @returns {object} End result
   */
  async endGame(gameId, reason = 'completed') {
    try {
      const game = this.activeGames.get(gameId);
      
      if (!game) {
        return { success: false, error: 'Game not found' };
      }

      const gameConfig = this.gameTypes.get(game.type);
      if (!gameConfig) {
        return { success: false, error: 'Game configuration not found' };
      }

      // Handle game ending
      await gameConfig.handler(game, 'end', { reason });

      game.state = 'ended';
      game.endTime = Date.now;
      game.endReason = reason;

      // Calculate results and distribute rewards
      const results = await this.calculateGameResults(game);
      game.results = results;

      // Update statistics
      await this.updateGameStatistics(game);

      // Distribute rewards
      await this.distributeGameRewards(game, results);

      // Remove from active games
      this.activeGames.delete(gameId);

      logger.info(`Ended game ${gameId} (${reason})`);
      return { success: true, results };

    } catch (error) {
      logger.error('Error ending game:', error);
      return { success: false, error: 'Failed to end game' };
    }
  }

  // Game Handlers

  /**
   * Handle number guessing game
   * @param {object} game - Game session
   * @param {string} action - Action type
   * @param {object} data - Action data
   */
  async handleNumberGuessing(game, action, data = {}) {
    try {
      switch (action) {
        case 'initialize':
          game.data.secretNumber = Math.floor(Math.random() * 100) + 1;
          game.data.guesses = 0;
          game.data.maxGuesses = 10;
          break;

        case 'answer':
          const guess = parseInt(data.answer);
          const player = data.player;
          
          if (isNaN(guess)) {
            return { success: false, error: 'Invalid number' };
          }

          game.data.guesses++;
          player.answers.push(guess);

          if (guess === game.data.secretNumber) {
            player.correct = 1;
            player.score = Math.max(100 - (game.data.guesses - 1) * 10, 10);
            return { success: true, correct: true, message: 'Correct!' };
          } else if (guess < game.data.secretNumber) {
            return { success: true, correct: false, message: 'Too low!' };
          } else {
            return { success: true, correct: false, message: 'Too high!' };
          }

        case 'end':
          if (game.data.guesses >= game.data.maxGuesses) {
            return { success: true, message: `Game over! The number was ${game.data.secretNumber}` };
          }
          break;
      }

      return { success: true };

    } catch (error) {
      logger.error('Error handling number guessing game:', error);
      return { success: false, error: 'Game error' };
    }
  }

  /**
   * Handle word guessing game
   * @param {object} game - Game session
   * @param {string} action - Action type
   * @param {object} data - Action data
   */
  async handleWordGuessing(game, action, data = {}) {
    try {
      switch (action) {
        case 'initialize':
          const words = this.questions.get('words') || [];
          game.data.secretWord = words[Math.floor(Math.random() * words.length)];
          game.data.guessedLetters = new Set();
          game.data.wrongGuesses = 0;
          game.data.maxWrongGuesses = 6;
          game.data.display = this.createWordDisplay(game.data.secretWord, game.data.guessedLetters);
          break;

        case 'answer':
          const letter = data.answer.toLowerCase();
          const player = data.player;
          
          if (letter.length !== 1) {
            return { success: false, error: 'Please guess one letter' };
          }

          if (game.data.guessedLetters.has(letter)) {
            return { success: false, error: 'Already guessed' };
          }

          game.data.guessedLetters.add(letter);
          player.answers.push(letter);

          if (game.data.secretWord.includes(letter)) {
            game.data.display = this.createWordDisplay(game.data.secretWord, game.data.guessedLetters);
            
            if (!game.data.display.includes('_')) {
              player.correct = 1;
              player.score = 100;
              return { success: true, correct: true, message: `Word completed: ${game.data.secretWord}` };
            }
            
            return { success: true, correct: true, message: 'Correct letter!' };
          } else {
            game.data.wrongGuesses++;
            
            if (game.data.wrongGuesses >= game.data.maxWrongGuesses) {
              return { success: true, correct: false, message: `Game over! The word was: ${game.data.secretWord}` };
            }
            
            return { success: true, correct: false, message: 'Wrong letter!' };
          }

        case 'end':
          break;
      }

      return { success: true };

    } catch (error) {
      logger.error('Error handling word guessing game:', error);
      return { success: false, error: 'Game error' };
    }
  }

  /**
   * Handle trivia quiz game
   * @param {object} game - Game session
   * @param {string} action - Action type
   * @param {object} data - Action data
   */
  async handleTriviaQuiz(game, action, data = {}) {
    try {
      switch (action) {
        case 'initialize':
          const questions = this.questions.get('trivia') || [];
          game.data.questions = this.shuffleArray([...questions]).slice(0, 5);
          game.data.currentQuestion = 0;
          game.data.questionStartTime = Date.now;
          break;

        case 'answer':
          if (game.data.currentQuestion >= game.data.questions.length) {
            return { success: false, error: 'Quiz completed' };
          }

          const question = game.data.questions[game.data.currentQuestion];
          const player = data.player;
          const answerIndex = parseInt(data.answer);
          
          player.answers.push(answerIndex);
          player.reactionTime.push(Date.now - game.data.questionStartTime);

          if (answerIndex === question.correct) {
            player.correct++;
            player.score += this.calculateQuestionScore(question.difficulty, Date.now - game.data.questionStartTime);
            return { success: true, correct: true, message: 'Correct!' };
          } else {
            return { success: true, correct: false, message: 'Wrong answer!' };
          }

        case 'next':
          game.data.currentQuestion++;
          game.data.questionStartTime = Date.now;
          break;

        case 'end':
          break;
      }

      return { success: true };

    } catch (error) {
      logger.error('Error handling trivia quiz game:', error);
      return { success: false, error: 'Game error' };
    }
  }

  /**
   * Handle math challenge game
   * @param {object} game - Game session
   * @param {string} action - Action type
   * @param {object} data - Action data
   */
  async handleMathChallenge(game, action, data = {}) {
    try {
      switch (action) {
        case 'initialize':
          game.data.problems = this.generateMathProblems(5);
          game.data.currentProblem = 0;
          game.data.problemStartTime = Date.now;
          break;

        case 'answer':
          if (game.data.currentProblem >= game.data.problems.length) {
            return { success: false, error: 'Challenge completed' };
          }

          const problem = game.data.problems[game.data.currentProblem];
          const player = data.player;
          const answer = parseFloat(data.answer);
          
          player.answers.push(answer);
          player.reactionTime.push(Date.now - game.data.problemStartTime);

          if (Math.abs(answer - problem.answer) < 0.001) {
            player.correct++;
            player.score += this.calculateQuestionScore(problem.difficulty, Date.now - game.data.problemStartTime);
            return { success: true, correct: true, message: 'Correct!' };
          } else {
            return { success: true, correct: false, message: 'Wrong answer!' };
          }

        case 'next':
          game.data.currentProblem++;
          game.data.problemStartTime = Date.now;
          break;

        case 'end':
          break;
      }

      return { success: true };

    } catch (error) {
      logger.error('Error handling math challenge game:', error);
      return { success: false, error: 'Game error' };
    }
  }

  /**
   * Handle word scramble game
   * @param {object} game - Game session
   * @param {string} action - Action type
   * @param {object} data - Action data
   */
  async handleWordScramble(game, action, data = {}) {
    try {
      switch (action) {
        case 'initialize':
          const words = this.questions.get('words') || [];
          game.data.words = this.shuffleArray([...words]).slice(0, 5);
          game.data.currentWord = 0;
          game.data.wordStartTime = Date.now;
          break;

        case 'answer':
          if (game.data.currentWord >= game.data.words.length) {
            return { success: false, error: 'Game completed' };
          }

          const word = game.data.words[game.data.currentWord];
          const player = data.player;
          const answer = data.answer.toLowerCase();
          
          player.answers.push(answer);
          player.reactionTime.push(Date.now - game.data.wordStartTime);

          if (answer === word) {
            player.correct++;
            player.score += this.calculateQuestionScore('normal', Date.now - game.data.wordStartTime);
            return { success: true, correct: true, message: 'Correct!' };
          } else {
            return { success: true, correct: false, message: 'Wrong word!' };
          }

        case 'next':
          game.data.currentWord++;
          game.data.wordStartTime = Date.now;
          break;

        case 'end':
          break;
      }

      return { success: true };

    } catch (error) {
      logger.error('Error handling word scramble game:', error);
      return { success: false, error: 'Game error' };
    }
  }

  /**
   * Handle reaction test game
   * @param {object} game - Game session
   * @param {string} action - Action type
   * @param {object} data - Action data
   */
  async handleReactionTest(game, action, data = {}) {
    try {
      switch (action) {
        case 'initialize':
          game.data.rounds = [];
          game.data.currentRound = 0;
          break;

        case 'start_round':
          const round = {
            startTime: Date.now,
            emoji: ['🎯', '⚡', '🔥', '💎', '🌟'][Math.floor(Math.random() * 5)],
            completed: false
          };
          
          game.data.rounds.push(round);
          game.data.currentRound = game.data.rounds.length - 1;
          break;

        case 'react':
          const currentRound = game.data.rounds[game.data.currentRound];
          const player = data.player;
          
          if (!currentRound.completed) {
            const reactionTime = Date.now - currentRound.startTime;
            player.reactionTime.push(reactionTime);
            player.score += Math.max(1000 - reactionTime, 100);
            currentRound.completed = true;
            
            return { success: true, reactionTime };
          }
          
          return { success: false, error: 'Already reacted' };

        case 'end':
          break;
      }

      return { success: true };

    } catch (error) {
      logger.error('Error handling reaction test game:', error);
      return { success: false, error: 'Game error' };
    }
  }

  /**
   * Handle memory game
   * @param {object} game - Game session
   * @param {string} action - Action type
   * @param {object} data - Action data
   */
  async handleMemoryGame(game, action, data = {}) {
    try {
      switch (action) {
        case 'initialize':
          game.data.sequence = this.generateMemorySequence(5);
          game.data.currentStep = 0;
          game.data.showingSequence = true;
          break;

        case 'answer':
          if (game.data.showingSequence) {
            return { success: false, error: 'Wait for sequence to complete' };
          }

          const player = data.player;
          const answer = parseInt(data.answer);
          
          player.answers.push(answer);

          if (answer === game.data.sequence[game.data.currentStep]) {
            game.data.currentStep++;
            player.score += 100;
            
            if (game.data.currentStep >= game.data.sequence.length) {
              player.correct = 1;
              return { success: true, correct: true, message: 'Sequence completed!' };
            }
            
            return { success: true, correct: true, message: 'Correct!' };
          } else {
            return { success: true, correct: false, message: 'Wrong sequence!' };
          }

        case 'end':
          break;
      }

      return { success: true };

    } catch (error) {
      logger.error('Error handling memory game:', error);
      return { success: false, error: 'Game error' };
    }
  }

  /**
   * Handle riddle game
   * @param {object} game - Game session
   * @param {string} action - Action type
   * @param {object} data - Action data
   */
  async handleRiddle(game, action, data = {}) {
    try {
      switch (action) {
        case 'initialize':
          const riddles = this.questions.get('riddles') || [];
          const selectedRiddle = riddles[Math.floor(Math.random() * riddles.length)];
          game.data.riddle = selectedRiddle.question;
          game.data.answer = selectedRiddle.answer.toLowerCase();
          game.data.hints = [];
          game.data.attempts = 0;
          game.data.maxAttempts = 3;
          break;

        case 'answer':
          const player = data.player;
          const answer = data.answer.toLowerCase();
          
          player.answers.push(answer);
          game.data.attempts++;

          if (answer === game.data.answer) {
            player.correct = 1;
            player.score = 200 - (game.data.attempts - 1) * 50;
            return { success: true, correct: true, message: 'Correct!' };
          } else if (game.data.attempts >= game.data.maxAttempts) {
            return { success: true, correct: false, message: `Game over! The answer was: ${game.data.answer}` };
          } else {
            return { success: true, correct: false, message: 'Wrong answer!' };
          }

        case 'end':
          break;
      }

      return { success: true };

    } catch (error) {
      logger.error('Error handling riddle game:', error);
      return { success: false, error: 'Game error' };
    }
  }

  // Helper Methods

  /**
   * Create word display for guessing game
   * @param {string} word - Secret word
   * @param {Set} guessedLetters - Guessed letters
   * @returns {string} Word display
   */
  createWordDisplay(word, guessedLetters) {
    return word.split('').map(letter => 
      guessedLetters.has(letter) ? letter : '_'
    ).join(' ');
  }

  /**
   * Generate math problems
   * @param {number} count - Number of problems
   * @returns {Array} Math problems
   */
  generateMathProblems(count) {
    const problems = [];
    
    for (let i = 0; i < count; i++) {
      const type = Math.floor(Math.random() * 4);
      let problem = {};
      
      switch (type) {
        case 0: // Addition
          const a = Math.floor(Math.random() * 50) + 1;
          const b = Math.floor(Math.random() * 50) + 1;
          problem = { question: `${a} + ${b}`, answer: a + b, difficulty: 'easy' };
          break;
          
        case 1: // Subtraction
          const c = Math.floor(Math.random() * 50) + 1;
          const d = Math.floor(Math.random() * c) + 1;
          problem = { question: `${c} - ${d}`, answer: c - d, difficulty: 'easy' };
          break;
          
        case 2: // Multiplication
          const e = Math.floor(Math.random() * 12) + 1;
          const f = Math.floor(Math.random() * 12) + 1;
          problem = { question: `${e} × ${f}`, answer: e * f, difficulty: 'normal' };
          break;
          
        case 3: // Division
          const g = Math.floor(Math.random() * 12) + 1;
          const h = Math.floor(Math.random() * 10) + 1;
          problem = { question: `${g * h} ÷ ${h}`, answer: g, difficulty: 'hard' };
          break;
      }
      
      problems.push(problem);
    }
    
    return problems;
  }

  /**
   * Generate memory sequence
   * @param {number} length - Sequence length
   * @returns {Array} Memory sequence
   */
  generateMemorySequence(length) {
    const sequence = [];
    for (let i = 0; i < length; i++) {
      sequence.push(Math.floor(Math.random() * 9) + 1);
    }
    return sequence;
  }

  /**
   * Calculate question score
   * @param {string} difficulty - Question difficulty
   * @param {number} timeTaken - Time taken in ms
   * @returns {number} Score
   */
  calculateQuestionScore(difficulty, timeTaken) {
    const baseScore = {
      easy: 50,
      normal: 100,
      hard: 200
    }[difficulty] || 100;

    const timeBonus = Math.max(0, 1 - (timeTaken / 30000)); // 30 seconds max
    const difficultyMultiplier = this.config.difficulties[difficulty]?.scoreMultiplier || 1.0;

    return Math.floor(baseScore * timeBonus * difficultyMultiplier);
  }

  /**
   * Shuffle array
   * @param {Array} array - Array to shuffle
   * @returns {Array} Shuffled array
   */
  shuffleArray(array) {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  /**
   * Calculate game results
   * @param {object} game - Game session
   * @returns {object} Game results
   */
  async calculateGameResults(game) {
    try {
      const players = Array.from(game.players.values());
      
      // Sort players by score
      players.sort((a, b) => b.score - a.score);

      // Assign ranks
      players.forEach((player, index) => {
        player.rank = index + 1;
      });

      return {
        gameId: game.id,
        gameType: game.type,
        players,
        duration: game.endTime - game.startTime,
        winner: players[0],
        totalPlayers: players.length
      };

    } catch (error) {
      logger.error('Error calculating game results:', error);
      return null;
    }
  }

  /**
   * Update game statistics
   * @param {object} game - Game session
   */
  async updateGameStatistics(game) {
    try {
      const stats = this.gameStats.get(game.type) || {
        totalGames: 0,
        totalPlayers: 0,
        averageScore: 0,
        totalScore: 0
      };

      stats.totalGames++;
      stats.totalPlayers += game.players.size;
      
      const totalScore = game.players.reduce((sum, player) => sum + player.score, 0);
      stats.totalScore += totalScore;
      stats.averageScore = stats.totalScore / stats.totalPlayers;

      this.gameStats.set(game.type, stats);

    } catch (error) {
      logger.error('Error updating game statistics:', error);
    }
  }

  /**
   * Distribute game rewards
   * @param {object} game - Game session
   * @param {object} results - Game results
   */
  async distributeGameRewards(game, results) {
    try {
      const gameService = getService('gameService');
      
      for (const player of results.players) {
        const sessionData = {
          gameType: game.type,
          score: player.score,
          rank: player.rank,
          totalPlayers: results.totalPlayers,
          perfect: player.rank === 1,
          serverId: game.channelId // This would be server ID in real implementation
        };

        // Create game session for reward calculation
        await gameService.startGameSession(player.userId, game.type, sessionData);
        await gameService.endGameSession(results.gameId, {
          score: player.score,
          rank: player.rank,
          perfect: player.rank === 1
        });
      }

    } catch (error) {
      logger.error('Error distributing game rewards:', error);
    }
  }

  /**
   * Clean up expired games
   */
  cleanupExpiredGames() {
    try {
      const now = Date.now();
      const expiredGames = [];

      for (const [gameId, game] of this.activeGames.entries()) {
        if (now - game.startTime > this.config.gameTimeout) {
          expiredGames.push(gameId);
        }
      }

      for (const gameId of expiredGames) {
        this.endGame(gameId, 'timeout');
      }

      if (expiredGames.length > 0) {
        logger.debug(`Cleaned up ${expiredGames.length} expired games`);
      }

    } catch (error) {
      logger.error('Error cleaning up expired games:', error);
    }
  }

  /**
   * Generate game ID
   * @returns {string} Game ID
   */
  generateGameId() {
    return `game_${Date.now()}_${Math.random().toString(36).substring(2, 16)}`;
  }

  /**
   * Save game statistics
   */
  async saveGameStats() {
    try {
      const jsonStore = getService('jsonStore');
      const allStats = {};
      
      for (const [gameType, stats] of this.gameStats.entries()) {
        allStats[gameType] = stats;
      }
      
      await jsonStore.write('minigame_statistics', allStats);
    } catch (error) {
      logger.error('Error saving game statistics:', error);
    }
  }

  /**
   * Get active game
   * @param {string} gameId - Game ID
   * @returns {object|null} Active game
   */
  getActiveGame(gameId) {
    return this.activeGames.get(gameId) || null;
  }

  /**
   * Get active games in channel
   * @param {string} channelId - Channel ID
   * @returns {Array} Active games
   */
  getActiveGamesInChannel(channelId) {
    return Array.from(this.activeGames.values())
      .filter(game => game.channelId === channelId && game.state === 'active');
  }

  /**
   * Get game statistics
   * @param {string} gameType - Game type (optional)
   * @returns {object} Game statistics
   */
  getGameStatistics(gameType = null) {
    if (gameType) {
      return this.gameStats.get(gameType) || null;
    }
    
    const allStats = {};
    for (const [type, stats] of this.gameStats.entries()) {
      allStats[type] = stats;
    }
    return allStats;
  }

  /**
   * Get mini game manager statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      totalGameTypes: this.gameTypes.size,
      activeGames: this.activeGames.size,
      totalQuestions: Array.from(this.questions.values())
        .reduce((sum, questions) => sum + (Array.isArray(questions) ? questions.length : 0), 0),
      totalStats: this.gameStats.size,
      config: this.config
    };
  }
}

module.exports = { MiniGameManager };
