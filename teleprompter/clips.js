const chapters = [
  {
    "number": "01",
    "title": "Hook",
    "start": 0,
    "duration": 10,
    "cues": [
      {
        "at": 0,
        "text": "Think of a game everyone you knew had growing up. Would it have been the same game if you’d grown up somewhere else?"
      }
    ]
  },
  {
    "number": "02",
    "title": "Worldwide sales and your guess",
    "start": 10,
    "duration": 15,
    "cues": [
      {
        "at": 0,
        "text": "We group games by when they came out. A worldwide chart gives you one winner, but here you can switch markets and see if that same game still comes first."
      },
      {
        "at": 12,
        "text": "How often? I’m guessing about half."
      }
    ]
  },
  {
    "number": "03",
    "title": "One console, three bestsellers",
    "start": 25,
    "duration": 12,
    "cues": [
      {
        "at": 0,
        "text": "In nineteen ninety-eight, PlayStation led in all three markets. Follow those lines."
      },
      {
        "at": 5,
        "text": "Crash in North America, Colin McRae Rally in Europe, and Resident Evil in Japan. And that’s just one console."
      }
    ]
  },
  {
    "number": "04",
    "title": "Watch the ranks reverse",
    "start": 37,
    "duration": 15,
    "cues": [
      {
        "at": 0,
        "text": "Across all consoles, Black Ops Two topped the worldwide chart for twenty-twelve releases. The orange line stays first in North America and Europe."
      },
      {
        "at": 9,
        "text": "Click Japan and the lines cross. Black Ops drops to twelfth. Animal Crossing’s first."
      }
    ]
  },
  {
    "number": "05",
    "title": "Where the copies sold",
    "start": 52,
    "duration": 11,
    "cues": [
      {
        "at": 0,
        "text": "That dashed line is Japan’s share for all twenty-twelve releases in these markets, sixteen percent. For Black Ops it’s three percent. For Animal Crossing, half."
      }
    ]
  },
  {
    "number": "06",
    "title": "Reveal the answer",
    "start": 63,
    "duration": 15,
    "cues": [
      {
        "at": 0,
        "text": "Was that a fluke? Each column is a release year. A mark means the worldwide bestseller also came first in that market."
      },
      {
        "at": 8,
        "text": "Three years out of twenty-one. I guessed half. All three times they agreed, it was a Pokémon game."
      }
    ]
  },
  {
    "number": "07",
    "title": "Market Lab",
    "start": 78,
    "duration": 18,
    "cues": [
      {
        "at": 0,
        "text": "If I were picking a genre based on North America alone, I’d make an action game. Now watch the slider."
      },
      {
        "at": 7,
        "text": "As I slide right, Japan matters more in the mix. Watch role-playing close the gap."
      },
      {
        "at": 13,
        "text": "There. At forty-six percent Japan, role-playing edges past action."
      }
    ]
  },
  {
    "number": "08",
    "title": "Return to a game you know",
    "start": 96,
    "duration": 10,
    "cues": [
      {
        "at": 0,
        "text": "Try FIFA Thirteen. Of every hundred copies sold across these markets, Europe bought seventy-eight. For all twenty-twelve releases, it was thirty-six."
      }
    ]
  },
  {
    "number": "09",
    "title": "Takeaway",
    "start": 106,
    "duration": 9,
    "cues": [
      {
        "at": 0,
        "text": "The worldwide chart picked Japan’s winner four times. If I ran a game shop in Tokyo, I’d check Japan’s chart first."
      }
    ]
  }
];

const lastChapter = chapters.at(-1);
const fullRun = {
  number: 'full',
  title: 'Full run',
  start: 0,
  duration: lastChapter.start + lastChapter.duration,
  cues: chapters.flatMap(chapter => chapter.cues.map(cue => ({ ...cue, at: chapter.start + cue.at })))
};
const clips = [fullRun, ...chapters];
