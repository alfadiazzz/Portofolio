---
slug: "logikaku"
locale: "en"
title: "LogikaKu"
kind: "web"
featured: false
order: 4
summary: "An interactive logic and algorithm learning tool for vocational high school (SMK) grade X TKJ and RPL students: lessons, exercises, quizzes, flowcharts and progress tracking."
stack:
  - "Laravel"
  - "PHP"
  - "Supabase (Postgres)"
  - "HTML"
  - "CSS"
  - "JavaScript"
role: "Laravel + Supabase web app"
image: "/projects/logikaku.png"
links:
  repo: "https://github.com/alfadiazzz/LogikaKu"
  live: "https://alfadiazzz.github.io/LogikaKu/"
group: false
---

An interactive **logic and algorithm** learning tool for vocational high school (SMK) grade X TKJ and RPL students. It covers lessons, interactive exercises, quizzes, flowcharts and progress tracking. The interface is in Indonesian.

![LogikaKu landing page](/projects/logikaku.png)

## Features

- 10 structured modules.
- Interactive exercises: truth tables, logic gates, propositions, flowcharts and a pseudocode tracer.
- Quizzes graded on the server, with a pass mark and the best score kept per module.
- Sign up, sign in, and forgot or change password (Laravel 13 + Supabase Postgres with RLS enabled).
- Plain HTML, CSS and JavaScript frontend with no build step, light and dark modes, and reduced-motion support.
- Two run modes: a static demo on GitHub Pages (data in `localStorage`) or a full server (Laravel + Supabase).

## Stack

Laravel 13, PHP 8.3+, Supabase (Postgres), HTML, CSS, JavaScript.

## Links

- [Live demo](https://alfadiazzz.github.io/LogikaKu/)
- [Repository](https://github.com/alfadiazzz/LogikaKu)
