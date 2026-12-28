package kz.qala.dala;

/** Переход сразу в нужный раздел сайта. Скрипт нажимает ту же кнопку, что нажал бы человек, и ставит __dala=1. */
final class Sections {
    static String js(String key, String section) {
        if (section.isEmpty()) return null;
        switch (key) {
            case "sport": return click("[data-sec=\"" + section + "\"]");
            case "qino": return click("[data-tab=\"" + section + "\"]");
            case "qala":
            case "music":
                String d = titles(section);
                return d == null ? null : "(function(){var d=" + d + ",n=0,o=0,t=setInterval(function(){"
                        + "if(++n>75){clearInterval(t);return}"
                        + "var b=[].slice.call(document.querySelectorAll('button[title]')).filter(function(x){return d.indexOf(x.title)>=0})[0];"
                        + "if(b){b.click();window.__dala=1;clearInterval(t);return}"
                        + "var m=document.querySelector('[data-more-nav]');if(m&&n-o>8){o=n;m.click()}"
                        + "},150)})()";
            default: return null; // Efir открывает раздел по адресу
        }
    }

    private static String click(String sel) {
        return "(function(){var n=0,t=setInterval(function(){var b=document.querySelector('" + sel + "');"
                + "if(b){b.click();window.__dala=1}if(b||++n>75)clearInterval(t)},150)})()";
    }

    /** Подсказки кнопок в списке сервисов QALA: казахский, русский, английский. */
    private static String titles(String section) {
        switch (section) {
            case "bus": return "[\"Жақын аялдамалар, қалай жетуге болады\", \"Остановки рядом, как доехать\", \"Nearby stops, trip planner\"]";
            case "map": return "[\"Нысандар, тұрақтар, маршрут\", \"Объекты, парковки, маршрут\", \"Places, parking, routes\"]";
            case "traffic": return "[\"Сергек, 7 күндік болжам\", \"Сергек, прогноз на 7 дней\", \"Sergek cameras, 7-day forecast\"]";
            case "wallet": return "[\"Толтыру, аударым, тарих\", \"Пополнение, переводы, история\", \"Top-ups, transfers, history\"]";
            case "info": return "[\"Бағам және жадынамалар\", \"Курсы и памятки\", \"Rates and how-to guides\"]";
            case "sport": return "[\"Концерт, театр, көрме, жүгіру\", \"Концерты, театр, выставки, пробежки\", \"Concerts, theatre, exhibitions, runs\"]";
            case "music": return "[\"Қазақ радиосы, Шалқар, Love Radio\", \"Қазақ радиосы, Шалқар, Love Radio\", \"Qazaq Radiosy, Shalqar, Love Radio\"]";
            case "tv": return "[\"Қазақстан арналары\", \"Казахстанские каналы\", \"Kazakhstan TV channels\"]";
            case "ai": return "[\"Сұрақ қойыңыз — дауыспен де\", \"Задайте вопрос, можно голосом\", \"Ask anything, by voice too\"]";
            default: return null;
        }
    }

    private Sections() {
    }
}
