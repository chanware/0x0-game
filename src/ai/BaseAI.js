// BaseAI.js
// Abstract base class for all AI implementations.
// To create a new AI, extend this class and override the update() method.
// The update() method receives the full game state and returns a movement
// direction. The GameScreen then applies that direction through the SAME
// Paddle.move() call a human player uses — the AI never gets to cheat by
// teleporting the paddle or reading state a player couldn't see.

export class BaseAI {
  constructor(paddle, config) {
    this.paddle = paddle;   // reference to the AI's paddle
    this.config = config;   // reference to CONFIG
  }

  // Override this in subclasses.
  // gameState: { ball: {x, y, vx, vy}, playerPaddle: {x, y}, aiPaddle: {x, y} }
  // Returns: -1 (move up), 0 (stay), 1 (move down)
  update(gameState) {
    throw new Error('BaseAI.update() must be implemented by subclass');
  }
}
