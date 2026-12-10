const museumSource = "https://www.pms-lj.si/en/museum-and-nature/fossils/fossils-in-slovenia/fossil-heritage-of-the-bela-cerkev-profile/";

// Publication localities replace incompatible PBDB geocodes. The replacement
// points represent the named modern places, without recalculating palaeopositions.
const corrections = {
  "653487": {
    locality: "Janeževa Gorca, Bizeljsko",
    region: "Posavje",
    latitude: 46.022,
    longitude: 15.676,
    coordinateSource: "https://javnipodatki.si/kulturna-dediscina/enota/bizeljsko-domacija-janezeva-gorca-56",
    locationNote: {
      en: "Mikuž and Pavšič tentatively identified the jaw fragment from Janeževa Gorca near Bizeljsko. The PBDB coordinates fall in Romania. The modern marker represents the named Slovenian locality approximately. A revised palaeocoordinate is unavailable.",
      zh: "Mikuž 与 Pavšič 暂定鉴定了比泽尔斯科附近雅内热瓦戈尔察的颌骨残片。PBDB 的坐标落在罗马尼亚。现代标记近似指示文献所载的斯洛文尼亚地名，尚无经校正的古坐标。",
      de: "Mikuž und Pavšič bestimmten das Kieferfragment von Janeževa Gorca bei Bizeljsko vorläufig. Die PBDB-Koordinaten liegen in Rumänien. Die Karte zeigt die ungefähre heutige Lage des Fundorts in Slowenien. Korrigierte Paläokoordinaten liegen nicht vor.",
      el: "Οι Mikuž και Pavšič ταυτοποίησαν προσωρινά το θραύσμα γνάθου από τη Janeževa Gorca κοντά στο Bizeljsko. Οι συντεταγμένες της PBDB βρίσκονται στη Ρουμανία. Ο δείκτης δίνει την κατά προσέγγιση σύγχρονη θέση της τοποθεσίας στη Σλοβενία. Δεν υπάρχουν διορθωμένες παλαιοσυντεταγμένες.",
    },
  },
  "786943": {
    locality: "Jesenice na Dolenjskem",
    region: "Lower Carniola",
    latitude: 45.859,
    longitude: 15.690,
    coordinateSource: "https://www.avp-rs.si/wp-content/uploads/2017/01/TRAKTORJI-LOKACIJE-TEREN-31.01.2017.pdf#page=11",
    locationNote: {
      en: "The 1892 description records the upper jaw from the vicinity of Jesenice in Carniola. The Slovenian Natural History Museum identifies it as Jesenice na Dolenjskem. PBDB maps it to Czechia. The modern marker represents the Slovenian settlement approximately. A revised palaeocoordinate is unavailable.",
      zh: "1892 年原始描述记载，上颌骨出自卡尼奥拉的耶塞尼采附近。斯洛文尼亚自然历史博物馆将地点确认为下卡尼奥拉的耶塞尼采。PBDB 将其标在捷克境内。现代标记近似指示这处斯洛文尼亚聚落，尚无经校正的古坐标。",
      de: "Die Erstbeschreibung von 1892 nennt einen Oberkiefer aus der Umgebung von Jesenice in Krain. Das Slowenische Naturkundemuseum identifiziert den Ort als Jesenice na Dolenjskem. Die PBDB verortet ihn in Tschechien. Die Karte zeigt die ungefähre heutige Lage des slowenischen Ortes. Korrigierte Paläokoordinaten liegen nicht vor.",
      el: "Η περιγραφή του 1892 αναφέρει την άνω γνάθο από την περιοχή του Jesenice στην Καρνιόλα. Το Μουσείο Φυσικής Ιστορίας της Σλοβενίας προσδιορίζει την τοποθεσία ως Jesenice na Dolenjskem. Η PBDB την τοποθετεί στην Τσεχία. Ο δείκτης δίνει την κατά προσέγγιση σύγχρονη θέση του σλοβενικού οικισμού. Δεν υπάρχουν διορθωμένες παλαιοσυντεταγμένες.",
    },
  },
};

export function correctFossilLocalities(records) {
  return records.map(record => {
    if (!Object.hasOwn(corrections, record.occurrenceId)) return record;
    return {
      ...record,
      ...corrections[record.occurrenceId],
      countryCode: "SI",
      country: "Slovenia",
      continent: "Europe",
      coordinateBasis: "documented locality approximation",
      coordinatePrecision: "locality",
      locationSource: museumSource,
      paleoLatitude: null,
      paleoLongitude: null,
      paleoModel: null,
      paleoAgeMa: null,
      paleoAlternate: null,
    };
  });
}
