const canvas = document.querySelector('#gameCanvas');
const c = canvas.getContext('2d');

const CANVAS_WIDTH = 1024;
const CANVAS_HEIGHT = 576;
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;


const gravity = 0.7;

let timer = 60;
let timerId;
let isGamePaused = false;


const player1HealthBar = document.getElementById('player1Health');
const player2HealthBar = document.getElementById('player2Health');
const timerDisplay = document.getElementById('timer');
const displayText = document.getElementById('displayText');
const restartButton = document.getElementById('restartButton');


class Sprite {
    constructor({
        position,
        imageSrc,
        scale = 1,
        framesMax = 1,
        offset = { x: 0, y: 0 }
    }) {
        this.position = position;
        this.width = 50;
        this.height = 150;
        this.scale = scale;
        this.offset = offset;
        
        this.image = new Image();
        this.image.onload = () => {
            console.log(`Image loaded successfully: ${imageSrc}`);
            this.width = (this.image.width / this.framesMax) * this.scale;
            this.height = this.image.height * this.scale;
        };
        this.image.onerror = (e) => {
            console.error(`ERROR: Failed to load image at path: ${imageSrc}`, e);
        };
        this.image.src = imageSrc;


        this.framesMax = framesMax;
        this.framesCurrent = 0;
        this.framesElapsed = 0;
        this.framesHold = 10;
    }


    draw() {

        if (!this.image || !this.image.complete) return;

        const frameWidth = this.image.width / this.framesMax;
        const frameHeight = this.image.height;
        
        c.save(); 

        let drawX = this.position.x - this.offset.x;
        let drawY = this.position.y - this.offset.y;

        if (this.facing !== undefined && this.facing === -1) { 

            c.translate(drawX + frameWidth * this.scale, drawY); 
            c.scale(-1, 1);
            drawX = 0;
            drawY = 0;
        } else if (this.facing !== undefined && this.facing === 1) {

             c.translate(drawX, drawY);
             drawX = 0;
             drawY = 0;
        }

        c.drawImage(
            this.image,
            this.framesCurrent * frameWidth,
            0,
            frameWidth,
            frameHeight,
            drawX,
            drawY,
            frameWidth * this.scale,
            frameHeight * this.scale
        );
        

        c.restore();
    }

    animateFrames() {
        this.framesElapsed++;

        if (this.framesElapsed % this.framesHold === 0) {
            if (this.framesCurrent < this.framesMax - 1) {
                this.framesCurrent++;
            } else {
                this.framesCurrent = 0;
            }
        }
    }


    update() {
        this.draw();
        this.animateFrames();
    }
}


class Fighter extends Sprite {
    constructor({
        position,
        velocity,
        name,
        imageSrc,
        scale = 2,
        framesMax = 1,
        offset = { x: 0, y: 0 },
        sprites,
        attackBox = { offset: {}, width: undefined, height: undefined }
    }) {
        super({
            position,
            imageSrc,
            scale,
            framesMax,
            offset
        });

        this.velocity = velocity;
        this.name = name; 
        this.width = 50 * scale; 
        this.height = 150 * scale; 
        this.lastKey;
        this.facing = 1;
        this.attackBox = {
            position: { x: this.position.x, y: this.position.y },
            offset: attackBox.offset,
            width: attackBox.width,
            height: attackBox.height,
        };
        this.isAttacking = false;
        this.health = 100;
        this.canAttack = true;
        this.attackCooldown = 500;
        this.isDead = false;


        this.sprites = sprites;
        for (const key in this.sprites) {
            this.sprites[key].image = new Image();
            
            this.sprites[key].image.onload = () => {
                console.log(`Fighter Sprite loaded: ${this.sprites[key].imageSrc}`);
            };
            this.sprites[key].image.onerror = (e) => {
                console.error(`Fighter Sprite ERROR: Failed to load ${this.sprites[key].imageSrc}`, e);
            };

            this.sprites[key].image.src = this.sprites[key].imageSrc;
        }
        

        this.image = this.sprites.idle.image;
        this.framesMax = this.sprites.idle.framesMax;
        this.framesHold = this.sprites.idle.framesHold || 10;
    }
    

    updateFacing() {
        if (this.name === 'player1') {
            if (this.velocity.x < 0) { 
                this.facing = 1;
            } else if (this.velocity.x > 0) {
                this.facing = -1;
            }
        } else if (this.name === 'player2') {

            if (this.velocity.x < 0) { 
                this.facing = -1; 
            } 

            else if (this.velocity.x > 0) {
                this.facing = 1; 
            }
        }
    }



    update() {
        this.draw();
        if (!this.isDead) this.animateFrames();

        this.position.x += this.velocity.x;
        this.position.y += this.velocity.y;
        
        this.updateFacing(); 
        this.attackBox.position.x = this.position.x;
        
        if (this.facing === 1) { 

            this.attackBox.position.x += this.attackBox.offset.x; 
        } else { 

             this.attackBox.position.x += this.width - this.attackBox.width + this.attackBox.offset.x;
        }
        
        this.attackBox.position.y = this.position.y + this.attackBox.offset.y;
        

        if (this.position.x < 0) {
            this.position.x = 0;
        } else if (this.position.x + this.width > canvas.width) {
            this.position.x = canvas.width - this.width;
        }


        if (this.position.y + this.height + this.velocity.y >= canvas.height - 96) {
            this.velocity.y = 0;
            this.position.y = canvas.height - this.height - 96;

            if (this.image === this.sprites.fall.image) {
                 this.switchSprite('idle');
            }
        } else {
            this.velocity.y += gravity;

            if (this.velocity.y < 0) {
                this.switchSprite('jump');
            } else if (this.velocity.y > 0) {
                this.switchSprite('fall');
            }
        }
    }


    attack(attackButtonElement = null) {

        if (!this.canAttack || this.isDead || this.image === this.sprites.attack1.image) return;
        
        this.switchSprite('attack1');
        this.canAttack = false;
        this.isAttacking = true;

        if (attackButtonElement) {
            attackButtonElement.classList.add('on-cooldown');
        }

        setTimeout(() => {
            this.canAttack = true;
            if (attackButtonElement) {
                attackButtonElement.classList.remove('on-cooldown');
            }
        }, this.attackCooldown);
    }

    takeHit(damage) {
        if (this.health <= 0) return;
        this.health -= damage;

        if (this.health <= 0) {
            this.switchSprite('death');
        } else {
            this.switchSprite('takeHit');
        }

        if (this.health < 0) {
            this.health = 0;
        }
    }


    switchSprite(sprite) {
        if (this.image === this.sprites.death.image) {
            if (this.framesCurrent === this.framesMax - 1)
                this.isDead = true;
            return;
        }

        if (
            this.image === this.sprites.attack1.image &&
            this.framesCurrent < this.framesMax - 1
        ) return;
         

        if (
            this.image === this.sprites.attack1.image &&
            this.framesCurrent === this.framesMax - 1
        ) {
            this.isAttacking = false;
        }

        if (
            this.image === this.sprites.takeHit.image &&
            this.framesCurrent < this.framesMax - 1
        ) return;

        if (
            (sprite === 'jump' && this.image !== this.sprites.jump.image) || 
            (sprite === 'fall' && this.image !== this.sprites.fall.image)
        ) {

        } else if (this.velocity.y !== 0) {

            return;
        }


        if (this.image !== this.sprites[sprite].image) {
            this.image = this.sprites[sprite].image;
            this.framesMax = this.sprites[sprite].framesMax;
            this.framesHold = this.sprites[sprite].framesHold || 10;
            this.framesCurrent = 0;
        }
    }
}



const background = new Sprite({
    position: { x: 0, y: 0 },
    imageSrc: 'background.png',
    framesMax: 1,
    scale: 1
});

const floor = new Sprite({
    position: { x: 0, y: canvas.height - 96 },
    imageSrc: ' ',
    framesMax: 1,
    scale: 1
});

const shop = new Sprite({
    position: { x: 600, y: 128 }, 
    imageSrc: 'shop.png',
    framesMax: 6, 
    scale: 2.5,
    framesHold: 10,
    offset: { x: 250, y: 150 } 
});



const p1Sprites = {
    idle: {
        imageSrc: 'kenji/Idle.png',
        framesMax: 4, 
        framesHold: 15
    },
    run: {
        imageSrc: 'kenji/Run.png', 
        framesMax: 8, 
        framesHold: 7
    },
    jump: {
        imageSrc: 'kenji/Jump.png', 
        framesMax: 1, 
        framesHold: 1 
    },
    fall: {
        imageSrc: 'kenji/Fall.png', 
        framesMax: 1, 
        framesHold: 1 
    },
    attack1: {
        imageSrc: 'kenji/Attack1.png', 
        framesMax: 4, 
        framesHold: 7
    },
    takeHit: {
        imageSrc: 'kenji/Take hit.png', 
        framesMax: 3, 
        framesHold: 10
    },
    death: {
        imageSrc: 'kenji/Death.png', 
        framesMax: 6, 
        framesHold: 10
    },
};

const p2Sprites = {
    idle: {
        imageSrc: 'samuraiMack/Idle.png',
        framesMax: 4, 
        framesHold: 15
    },
    run: {
        imageSrc: 'samuraiMack/Run.png', 
        framesMax: 8, 
        framesHold: 7
    },
    jump: {
        imageSrc: 'samuraiMack/Jump.png', 
        framesMax: 1, 
        framesHold: 1
    },
    fall: {
        imageSrc: 'samuraiMack/Fall.png', 
        framesMax: 1, 
        framesHold: 1
    },
    attack1: {
        imageSrc: 'samuraiMack/Attack1.png', 
        framesMax: 4, 
        framesHold: 7
    },
    takeHit: {
        imageSrc: 'samuraiMack/Take hit.png', 
        framesMax: 3, 
        framesHold: 10
    },
    death: {
        imageSrc: 'samuraiMack/Death.png', 
        framesMax: 6, 
        framesHold: 10
    },
};



const player1 = new Fighter({
    position: { x: 0, y: 0 },
    velocity: { x: 0, y: 0 },
    name: 'player1',
    scale: 2, 
    offset: { x: 0, y: 0 }, 
    sprites: p1Sprites,
    attackBox: {
        offset: { x: 50, y: 0 },
        width: 100,
        height: 50
    }
});
player1.facing = 1;


const player2 = new Fighter({
    position: { x: 700, y: 0 },
    velocity: { x: 0, y: 0 },
    name: 'player2',
    scale: 2,
    offset: { x: 0, y: 0 },
    sprites: p2Sprites,
    attackBox: {
        offset: { x: -100, y: 0 },
        width: 100,
        height: 50
    }
});
player2.facing = -1;


const keys = {
    a: { pressed: false },
    d: { pressed: false },
    w: { pressed: false },
    ' ': { pressed: false },
    

    ArrowRight: { pressed: false },
    ArrowLeft: { pressed: false },
    ArrowUp: { pressed: false },
    Enter: { pressed: false }
};

function rectangularCollision({ rectangle1, rectangle2 }) {
    return (

        rectangle1.position.x + rectangle1.width >= rectangle2.position.x &&
        rectangle1.position.x <= rectangle2.position.x + rectangle2.width &&

        rectangle1.position.y + rectangle1.height >= rectangle2.position.y &&
        rectangle1.position.y <= rectangle2.position.y + rectangle2.height
    );
}

function determineWinner({ player1, player2, timerId }) {
    clearTimeout(timerId);
    displayText.style.display = 'block';
    restartButton.style.display = 'block';
    isGamePaused = true;
    

    document.querySelectorAll('.control-zone button').forEach(button => {
        button.disabled = true;
    });

    if (player1.health === player2.health) {
        displayText.innerHTML = '무승부!';
    } else if (player1.health > player2.health) {
        displayText.innerHTML = '플레이어 1 (Kenji) 승리!';
    } else if (player2.health > player1.health) {
        displayText.innerHTML = '플레이어 2 (Samurai Mack) 승리!';
    }
}

function decreaseTimer() {
    if (timer > 0) {
        timerId = setTimeout(decreaseTimer, 1000);
        timer--;
        timerDisplay.innerHTML = timer;
    }

    if (timer === 0) {
        determineWinner({ player1, player2, timerId });
    }
}

function restartGame() {

    player1.health = 100;
    player2.health = 100;
    timer = 60;
    isGamePaused = false;

    player1.position = { x: 100, y: 0 };
    player2.position = { x: 800, y: 0 };
    player1.velocity = { x: 0, y: 0 };
    player2.velocity = { x: 0, y: 0 };
    player1.canAttack = true; 
    player2.canAttack = true;
    player1.isDead = false;
    player2.isDead = false;
    player1.switchSprite('idle');
    player2.switchSprite('idle');
    player1.facing = 1;
    player2.facing = -1;
    


    player1HealthBar.style.width = '100%';
    player2HealthBar.style.width = '100%';
    displayText.style.display = 'none';
    restartButton.style.display = 'none';
    
 
    document.querySelectorAll('.control-zone button').forEach(button => {
        button.disabled = false;
        button.classList.remove('on-cooldown');
    });

    decreaseTimer();

    if (!animationFrameId) {
        animate();
    }
}



let animationFrameId;

function animate() {
    animationFrameId = window.requestAnimationFrame(animate);

    if (isGamePaused) return; 

    c.clearRect(0, 0, canvas.width, canvas.height); 


    c.fillStyle = '#1a1a2e';
    c.fillRect(0, 0, canvas.width, canvas.height);

    background.update();
    shop.update(); 
    floor.draw(); 


    player1.update();
    player2.update();


    player1.velocity.x = 0;

    if (!player1.isDead) {
        if (keys.a.pressed && player1.lastKey === 'a') {
            player1.velocity.x = -5;
            if (player1.velocity.y === 0) player1.switchSprite('run'); 
        } 
        else if (keys.d.pressed && player1.lastKey === 'd') {
            player1.velocity.x = 5;
            if (player1.velocity.y === 0) player1.switchSprite('run');
        } 
        else {
            if (player1.velocity.y === 0 && player1.image !== player1.sprites.attack1.image && player1.image !== player1.sprites.takeHit.image) {
                player1.switchSprite('idle');
            }
        }
    }



    player2.velocity.x = 0;

    if (!player2.isDead) {
        if (keys.ArrowLeft.pressed && player2.lastKey === 'ArrowLeft') {
            player2.velocity.x = -5;
            if (player2.velocity.y === 0) player2.switchSprite('run');
        } else if (keys.ArrowRight.pressed && player2.lastKey === 'ArrowRight') {
            player2.velocity.x = 5;
            if (player2.velocity.y === 0) player2.switchSprite('run');
        } else {
            if (player2.velocity.y === 0 && player2.image !== player2.sprites.attack1.image && player2.image !== player2.sprites.takeHit.image) {
                player2.switchSprite('idle');
            }
        }
    }



    if (
        player1.isAttacking &&
        player1.framesCurrent === Math.floor(player1.framesMax / 2) &&
        rectangularCollision({
            rectangle1: player1.attackBox,
            rectangle2: player2,
        })
    ) {
        player2.takeHit(10);
        player2HealthBar.style.width = player2.health + '%';
        player1.isAttacking = false;
    }

    if (
        player2.isAttacking &&
        player2.framesCurrent === Math.floor(player2.framesMax / 2) && 
        rectangularCollision({
            rectangle1: player2.attackBox,
            rectangle2: player1,
        })
    ) {
        player1.takeHit(10);
        player1HealthBar.style.width = player1.health + '%';
        player2.isAttacking = false;
    }
    
    // 체력 0 확인 및 게임 종료
    if (player1.health <= 0 || player2.health <= 0) {
        determineWinner({ player1, player2, timerId });
    }
}


window.addEventListener('keydown', (event) => {
    if (isGamePaused && event.key !== 'r' && event.key !== 'R') return;
    if (player1.isDead || player2.isDead) return;

    switch (event.key) {

        case 'd':
            keys.d.pressed = true;
            player1.lastKey = 'd';
            break;
        case 'a':
            keys.a.pressed = true;
            player1.lastKey = 'a';
            break;
        case 'w':
            if (player1.velocity.y === 0) {
                player1.velocity.y = -20;
            }
            break;
        case ' ':
            player1.attack(document.getElementById('p1AttackButton'));
            break;


        case 'ArrowRight':
            keys.ArrowRight.pressed = true;
            player2.lastKey = 'ArrowRight';
            break;
        case 'ArrowLeft':
            keys.ArrowLeft.pressed = true;
            player2.lastKey = 'ArrowLeft';
            break;
        case 'ArrowUp':
            if (player2.velocity.y === 0) {
                player2.velocity.y = -20;
            }
            break;
        case 'Enter':
            player2.attack(document.getElementById('p2AttackButton'));
            break;
        
 
        case 'r':
        case 'R':
            if (isGamePaused) {
                restartGame();
            }
            break;
    }
});

window.addEventListener('keyup', (event) => {
    switch (event.key) {
        case 'd':
            keys.d.pressed = false;
            break;
        case 'a':
            keys.a.pressed = false;
            break;

        case 'ArrowRight':
            keys.ArrowRight.pressed = false;
            break;
        case 'ArrowLeft':
            keys.ArrowLeft.pressed = false;
            break;
    }
});

const controlButtons = document.querySelectorAll('.control-zone button');

const handleDown = (event) => {
    if (isGamePaused || player1.isDead || player2.isDead) return;
    const key = event.currentTarget.dataset.key;

    if (['a', 'd', 'ArrowLeft', 'ArrowRight'].includes(key)) {
        keys[key].pressed = true;
        if (key === 'a' || key === 'd') player1.lastKey = key;
        else if (key === 'ArrowLeft' || key === 'ArrowRight') player2.lastKey = key;
        
    } else if (key === 'w' || key === 'ArrowUp') {
        const fighter = (key === 'w') ? player1 : player2;
        if (fighter.velocity.y === 0) {
            fighter.velocity.y = -20;
        }
    } else if (key === ' ' || key === 'Enter') {
        const fighter = (key === ' ') ? player1 : player2;

        fighter.attack(event.currentTarget);
    }
};

const handleUp = (event) => {
    const key = event.currentTarget.dataset.key;
    if (['a', 'd', 'ArrowLeft', 'ArrowRight'].includes(key)) {
        keys[key].pressed = false;
    }
};

controlButtons.forEach(button => {

    button.addEventListener('mousedown', handleDown);
    button.addEventListener('mouseup', handleUp);
    button.addEventListener('mouseleave', handleUp); 

    button.addEventListener('touchstart', (e) => {
        e.preventDefault(); 

        handleDown(e.touches[0].target.closest('button') ? { currentTarget: e.touches[0].target.closest('button') } : e);
    }, { passive: false });

    button.addEventListener('touchend', handleUp);
});



function resizeCanvas() {
    const aspectRatio = CANVAS_WIDTH / CANVAS_HEIGHT;
    let width = window.innerWidth * 0.9;
    let height = window.innerHeight * 0.9;
    const uiContainer = document.getElementById('uiContainer');
    const p1Controls = document.getElementById('p1Controls');
    const p2Controls = document.getElementById('p2Controls');


    if (width / height > aspectRatio) {
        width = height * aspectRatio;
    } else {
        height = width / aspectRatio;
    }
    
    const maxWidth = CANVAS_WIDTH;
    const maxHeight = CANVAS_HEIGHT;

    if (width > maxWidth) {
        width = maxWidth;
        height = maxWidth / aspectRatio;
    }
    if (height > maxHeight) {
        height = maxHeight;
        width = maxHeight * aspectRatio;
    }


    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    uiContainer.style.width = `${width}px`;
    p1Controls.style.height = `${height * 0.35}px`;
    p2Controls.style.height = `${height * 0.35}px`;
}

window.addEventListener('load', () => {
    resizeCanvas();
    animate();
    decreaseTimer();
});
window.addEventListener('resize', resizeCanvas);